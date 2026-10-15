package com.pav.vini;

import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class AskRateLimiter {
    private static final long WINDOW_MILLIS = 60_000;
    private static final int MAX_REQUESTS = 10;
    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();

    public boolean allow(String clientId) {
        long now = Instant.now().toEpochMilli();
        Window window = windows.compute(clientId, (key, current) -> {
            if (current == null || now - current.startedAt() >= WINDOW_MILLIS) {
                return new Window(now, 1);
            }
            return new Window(current.startedAt(), current.requests() + 1);
        });

        if (windows.size() > 10_000) {
            windows.entrySet().removeIf(entry -> now - entry.getValue().startedAt() >= WINDOW_MILLIS);
        }
        return window.requests() <= MAX_REQUESTS;
    }

    private record Window(long startedAt, int requests) {}
}
