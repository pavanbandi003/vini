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
import java.util.ArrayList;
import java.util.HashSet;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class NewsApiClient {
    private static final Set<String> CATEGORIES = Set.of(
            "general", "business", "entertainment", "science", "sports", "technology"
    );
    private static final long CACHE_TTL_MILLIS = 120_000;

    private final String apiKey;
    private final String newsDataApiKey;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final ConcurrentHashMap<String, CachedHeadlines> cache = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, ConcurrentHashMap<Integer, String>> newsDataCursors =
            new ConcurrentHashMap<>();

    public NewsApiClient(
            @Value("${NEWSAPI_API_KEY:}") String apiKey,
            @Value("${NEWSDATA_API_KEY:}") String newsDataApiKey,
            ObjectMapper objectMapper
    ) {
        this.apiKey = apiKey;
        this.newsDataApiKey = newsDataApiKey;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder().connectTimeout(java.time.Duration.ofSeconds(8)).build();
    }

    public boolean isConfigured() {
        return isNewsApiConfigured() || isNewsDataConfigured();
    }

    public boolean isNewsApiConfigured() {
        return !apiKey.isBlank();
    }

    public boolean isNewsDataConfigured() {
        return !newsDataApiKey.isBlank();
    }

    public boolean isSupportedCategory(String category) {
        return CATEGORIES.contains(category);
    }

    public NewsPage headlines(String category, int page) throws IOException, InterruptedException {
        String cacheKey = category + ":" + page;
        CachedHeadlines cached = cache.get(cacheKey);
        long now = Instant.now().toEpochMilli();
        if (cached != null && now - cached.fetchedAt() < CACHE_TTL_MILLIS) {
            return cached.page();
        }

        List<List<NewsArticle>> providerArticles = new ArrayList<>();
        List<String> warnings = new ArrayList<>();
        boolean hasMore = false;
        if (isNewsApiConfigured()) {
            try {
                ProviderPage result = newsApiHeadlines(category, page);
                providerArticles.add(result.articles());
                hasMore |= result.hasMore();
            } catch (IOException exception) {
                warnings.add("NewsAPI.org is temporarily unavailable.");
            }
        }
        if (isNewsDataConfigured()) {
            try {
                ProviderPage result = newsDataHeadlines(category, page);
                providerArticles.add(result.articles());
                hasMore |= result.hasMore();
            } catch (IOException exception) {
                warnings.add("NewsData.io is temporarily unavailable.");
            }
        }
        if (providerArticles.isEmpty()) {
            throw new IOException(String.join(" ", warnings));
        }
        List<NewsArticle> articles = new ArrayList<>();
        Set<String> seenUrls = new HashSet<>();
        for (int index = 0; index < providerArticles.stream().mapToInt(List::size).max().orElse(0); index++) {
            for (List<NewsArticle> results : providerArticles) {
                if (index < results.size()) {
                    NewsArticle article = results.get(index);
                    if (article.url() != null && seenUrls.add(article.url())) {
                        articles.add(article);
                    }
                }
            }
        }
        NewsPage newsPage = new NewsPage(articles, page, hasMore, warnings);
        cache.put(cacheKey, new CachedHeadlines(now, newsPage));
        cache.entrySet().removeIf(entry ->
                now - entry.getValue().fetchedAt() >= CACHE_TTL_MILLIS);
        return newsPage;
    }

    private ProviderPage newsApiHeadlines(String category, int page) throws IOException, InterruptedException {
        String encodedCategory = URLEncoder.encode(category, StandardCharsets.UTF_8);
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("https://newsapi.org/v2/top-headlines?country=us&category="
                        + encodedCategory + "&pageSize=10&page=" + page))
                .timeout(java.time.Duration.ofSeconds(12))
                .header("X-Api-Key", apiKey)
                .GET()
                .build();
        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            throw new IOException("NewsAPI.org returned HTTP " + response.statusCode());
        }
        JsonNode payload = objectMapper.readTree(response.body());
        if (!"ok".equals(payload.path("status").asText())
                || !payload.path("articles").isArray()
                || !payload.path("totalResults").canConvertToInt()
                || payload.path("totalResults").asInt() < 0) {
            throw new IOException("NewsAPI.org returned an invalid response");
        }
        List<NewsArticle> articles = objectMapper.readerForListOf(NewsArticle.class)
                .readValue(objectMapper.writeValueAsBytes(payload.path("articles")));
        return new ProviderPage(articles, (long) page * 10 < payload.path("totalResults").asInt());
    }

    private ProviderPage newsDataHeadlines(String category, int page) throws IOException, InterruptedException {
        ConcurrentHashMap<Integer, String> cursors = newsDataCursors.computeIfAbsent(
                category, ignored -> new ConcurrentHashMap<>());
        if (page == 1) {
            cursors.clear();
        }
        String cursor = page == 1 ? null : cursors.get(page);
        if (page > 1 && cursor == null) {
            return new ProviderPage(List.of(), false);
        }
        String newsDataCategory = category.equals("general") ? "top" : category;
        String query = "apikey=" + URLEncoder.encode(newsDataApiKey, StandardCharsets.UTF_8)
                + "&country=us&language=en&category="
                + URLEncoder.encode(newsDataCategory, StandardCharsets.UTF_8)
                + "&size=10";
        if (cursor != null) {
            query += "&page=" + URLEncoder.encode(cursor, StandardCharsets.UTF_8);
        }
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("https://newsdata.io/api/1/latest?" + query))
                .timeout(java.time.Duration.ofSeconds(12))
                .GET()
                .build();
        HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            throw new IOException("NewsData.io returned HTTP " + response.statusCode());
        }
        JsonNode payload = objectMapper.readTree(response.body());
        if (!"success".equals(payload.path("status").asText()) || !payload.path("results").isArray()) {
            throw new IOException("NewsData.io returned an invalid response");
        }
        List<NewsArticle> articles = new ArrayList<>();
        for (JsonNode article : payload.path("results")) {
            String title = article.path("title").asText(null);
            String url = article.path("link").asText(null);
            if (title == null || title.isBlank() || url == null || !url.matches("^https?://.*")) {
                continue;
            }
            articles.add(new NewsArticle(
                    title,
                    article.path("description").asText(null),
                    url,
                    article.path("image_url").asText(null),
                    article.path("pubDate").asText(null),
                    Map.of("name", article.path("source_name").asText("NewsData.io"))
            ));
        }
        String nextPage = payload.path("nextPage").asText("");
        if (!nextPage.isBlank()) {
            cursors.put(page + 1, nextPage);
        }
        return new ProviderPage(articles, !nextPage.isBlank());
    }

    public record NewsPage(List<NewsArticle> articles, int page, boolean hasMore, List<String> warnings) {}

    public record NewsArticle(
            String title,
            String description,
            String url,
            String urlToImage,
            String publishedAt,
            Map<String, String> source
    ) {}

    private record CachedHeadlines(long fetchedAt, NewsPage page) {}
    private record ProviderPage(List<NewsArticle> articles, boolean hasMore) {}

    public static class NewsProviderRateLimitException extends IOException {
        private static final long serialVersionUID = 1L;
    }

    public static class NewsProviderAuthenticationException extends IOException {
        private static final long serialVersionUID = 1L;
    }
}
