package com.pav.vini;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class NewsApiClient {
    private static final Set<String> CATEGORIES = Set.of(
            "general", "business", "entertainment", "science", "sports", "technology"
    );
    private static final long CACHE_TTL_MILLIS = 120_000;

    private final String apiKey;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final ConcurrentHashMap<String, CachedHeadlines> cache = new ConcurrentHashMap<>();

    public NewsApiClient(
            @Value("${NEWSAPI_API_KEY:}") String apiKey,
            ObjectMapper objectMapper
    ) {
        this.apiKey = apiKey;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder().connectTimeout(java.time.Duration.ofSeconds(8)).build();
    }

    public boolean isConfigured() {
        return !apiKey.isBlank();
    }

    public boolean isSupportedCategory(String category) {
        return CATEGORIES.contains(category);
    }

    public List<NewsArticle> headlines(String category) throws IOException, InterruptedException {
        CachedHeadlines cached = cache.get(category);
        long now = Instant.now().toEpochMilli();
        if (cached != null && now - cached.fetchedAt() < CACHE_TTL_MILLIS) {
            return cached.articles();
        }

        String encodedCategory = URLEncoder.encode(category, StandardCharsets.UTF_8);
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("https://newsapi.org/v2/top-headlines?country=us&category="
                        + encodedCategory + "&pageSize=20"))
                .timeout(java.time.Duration.ofSeconds(12))
                .header("X-Api-Key", apiKey)
                .GET()
                .build();
        HttpResponse<String> response = httpClient.send(
                request,
                HttpResponse.BodyHandlers.ofString()
        );
        if (response.statusCode() == 429) {
            throw new NewsProviderRateLimitException();
        }
        if (response.statusCode() == 401 || response.statusCode() == 403) {
            throw new NewsProviderAuthenticationException();
        }
        if (response.statusCode() != 200) {
            throw new IOException("News provider returned HTTP " + response.statusCode());
        }

        JsonNode payload = objectMapper.readTree(response.body());
        if (!"ok".equals(payload.path("status").asText())
                || !payload.path("articles").isArray()) {
            throw new IOException("News provider returned an invalid response");
        }

        List<NewsArticle> articles = objectMapper.readerForListOf(NewsArticle.class)
                .readValue(objectMapper.writeValueAsBytes(payload.path("articles")));
        cache.put(category, new CachedHeadlines(now, articles));
        cache.entrySet().removeIf(entry ->
                now - entry.getValue().fetchedAt() >= CACHE_TTL_MILLIS);
        return articles;
    }

    public record NewsArticle(
            String title,
            String description,
            String url,
            String urlToImage,
            String publishedAt,
            Map<String, String> source
    ) {}

    private record CachedHeadlines(long fetchedAt, List<NewsArticle> articles) {}

    public static class NewsProviderRateLimitException extends IOException {
        private static final long serialVersionUID = 1L;
    }

    public static class NewsProviderAuthenticationException extends IOException {
        private static final long serialVersionUID = 1L;
    }
}
