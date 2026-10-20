package com.pav.vini;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {"OPENAI_API_KEY=", "OPENAI_MODEL=", "NEWSAPI_API_KEY=", "NEWSDATA_API_KEY="})
@AutoConfigureMockMvc
class ApiControllerTest {
    @Autowired
    private MockMvc mockMvc;

    @Test
    void healthReportsApiAvailableWithoutAiCredentials() throws Exception {
        mockMvc.perform(get("/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ok").value(true))
                .andExpect(jsonPath("$.aiConfigured").value(false))
                .andExpect(jsonPath("$.newsConfigured").value(false))
                .andExpect(jsonPath("$.newsApiConfigured").value(false))
                .andExpect(jsonPath("$.newsDataConfigured").value(false))
                .andExpect(jsonPath("$.mode").value("sample-stories"));
    }

    @Test
    void newsReportsMissingProviderConfiguration() throws Exception {
        mockMvc.perform(get("/news"))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.error").value(
                        "Configure NEWSAPI_API_KEY or NEWSDATA_API_KEY on the server to enable live headlines."
                ));
    }

    @Test
    void newsRejectsUnsupportedCategories() throws Exception {
        mockMvc.perform(get("/news").param("category", "local"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void newsRejectsNonPositivePage() throws Exception {
        mockMvc.perform(get("/news").param("page", "0"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Page must be a positive integer."));
    }

    @Test
    void askRejectsUnknownStory() throws Exception {
        mockMvc.perform(post("/ask")
                        .contentType("application/json")
                        .content("""
                                {"storyId":"unknown","question":"What is the context?"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").exists());
    }

    @Test
    void askReportsMissingAiConfiguration() throws Exception {
        mockMvc.perform(post("/ask")
                        .contentType("application/json")
                        .content("""
                                {"storyId":"ai","question":"What is the context?"}
                                """))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.error").value("Configure OPENAI_API_KEY and OPENAI_MODEL on the server."));
    }
}
