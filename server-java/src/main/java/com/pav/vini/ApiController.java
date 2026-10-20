package com.pav.vini;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.http.converter.HttpMessageNotReadableException;

import java.io.IOException;
import java.util.Map;

@RestController
@RequestMapping
public class ApiController {
    private final StoryCatalog stories;
    private final OpenAiClient openAiClient;
    private final NewsApiClient newsApiClient;
    private final AskRateLimiter rateLimiter;

    public ApiController(
            StoryCatalog stories,
            OpenAiClient openAiClient,
            NewsApiClient newsApiClient,
            AskRateLimiter rateLimiter
    ) {
        this.stories = stories;
        this.openAiClient = openAiClient;
        this.newsApiClient = newsApiClient;
        this.rateLimiter = rateLimiter;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of(
                "ok", true,
                "aiConfigured", openAiClient.isConfigured(),
                "newsConfigured", newsApiClient.isConfigured(),
                "newsApiConfigured", newsApiClient.isNewsApiConfigured(),
                "newsDataConfigured", newsApiClient.isNewsDataConfigured(),
                "mode", "sample-stories"
        );
    }

    @GetMapping("/news")
    public ResponseEntity<Map<String, Object>> news(
            @RequestParam(defaultValue = "general") String category,
            @RequestParam(defaultValue = "1") int page
    ) {
        if (!newsApiClient.isSupportedCategory(category)) {
            return error(HttpStatus.BAD_REQUEST, "Choose a supported news category.");
        }
        if (page < 1) {
            return error(HttpStatus.BAD_REQUEST, "Page must be a positive integer.");
        }
        if (!newsApiClient.isConfigured()) {
            return error(HttpStatus.SERVICE_UNAVAILABLE,
                    "Configure NEWSAPI_API_KEY or NEWSDATA_API_KEY on the server to enable live headlines.");
        }

        try {
            NewsApiClient.NewsPage newsPage = newsApiClient.headlines(category, page);
            return ResponseEntity.ok(Map.of(
                    "articles", newsPage.articles(),
                    "page", newsPage.page(),
                    "hasMore", newsPage.hasMore(),
                    "warnings", newsPage.warnings()
            ));
        } catch (NewsApiClient.NewsProviderRateLimitException exception) {
            return error(HttpStatus.TOO_MANY_REQUESTS, "The news provider request limit has been reached.");
        } catch (NewsApiClient.NewsProviderAuthenticationException exception) {
            return error(HttpStatus.BAD_GATEWAY, "NewsAPI rejected the backend key. Check NEWSAPI_API_KEY.");
        } catch (IOException exception) {
            return error(HttpStatus.BAD_GATEWAY, "News providers are temporarily unavailable. Check the server keys and provider limits.");
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            return error(HttpStatus.BAD_GATEWAY, "Unable to retrieve live headlines.");
        }
    }

    @PostMapping("/ask")
    public ResponseEntity<Map<String, Object>> ask(
            @RequestBody JsonNode body,
            ServletWebRequest request
    ) throws IOException, InterruptedException {
        String clientId = request.getRequest().getRemoteAddr();
        if (!rateLimiter.allow(clientId)) {
            return error(HttpStatus.TOO_MANY_REQUESTS, "Please wait a minute before asking again.");
        }

        String storyId = body.path("storyId").asText("");
        JsonNode questionNode = body.path("question");
        if (storyId.isBlank() || !questionNode.isTextual()) {
            return invalidRequest();
        }
        String question = questionNode.asText();
        if (question.isBlank() || question.length() > 500) {
            return invalidRequest();
        }

        StoryCatalog.Story story = stories.findById(storyId).orElse(null);
        if (story == null) {
            return invalidRequest();
        }
        if (!openAiClient.isConfigured()) {
            return error(HttpStatus.SERVICE_UNAVAILABLE, "Configure OPENAI_API_KEY and OPENAI_MODEL on the server.");
        }

        try {
            String answer = openAiClient.answer(story, question.trim());
            return ResponseEntity.ok(Map.of(
                    "answer", answer,
                    "sources", new Object[]{Map.of("label", story.source(), "url", story.url())},
                    "mode", "sample-stories"
            ));
        } catch (IOException exception) {
            return error(HttpStatus.BAD_GATEWAY, "AI provider is unavailable.");
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            return error(HttpStatus.BAD_GATEWAY, "Unable to complete the request.");
        }
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, Object>> invalidJson() {
        return error(HttpStatus.BAD_REQUEST, "Invalid JSON");
    }

    private ResponseEntity<Map<String, Object>> invalidRequest() {
        return error(HttpStatus.BAD_REQUEST, "A valid storyId and a question of 1–500 characters are required.");
    }

    private ResponseEntity<Map<String, Object>> error(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(Map.of("error", message));
    }
}
