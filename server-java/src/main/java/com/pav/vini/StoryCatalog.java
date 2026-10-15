package com.pav.vini;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;

@Component
public class StoryCatalog {
    private final List<Story> stories;

    public StoryCatalog(ObjectMapper objectMapper) throws IOException {
        try (var input = new ClassPathResource("stories.json").getInputStream()) {
            stories = Arrays.asList(objectMapper.readValue(input, Story[].class));
        }
    }

    public Optional<Story> findById(String id) {
        return stories.stream().filter(story -> story.id().equals(id)).findFirst();
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Story(
            String id,
            String title,
            String summary,
            String context,
            String source,
            String url
    ) {}
}
