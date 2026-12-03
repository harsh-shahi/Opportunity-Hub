package com.hub.opportunity.ai;

import com.hub.opportunity.job.Job;
import com.hub.opportunity.resume.Resume;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.document.Document;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class VectorIndexService {

    private final VectorStore vectorStore;

    public void indexResume(Resume resume) {
        Document doc = new Document(
                uuidFor("resume", resume.getId()),
                resume.getContent(),
                Map.of("type", "resume", "refId", resume.getId()));
        store(doc, "resume " + resume.getId());
    }

    public void indexJob(Job job) {
        String text = job.getTitle() + "\n" + job.getDescription()
                + (job.getLocation() != null ? "\nLocation: " + job.getLocation() : "");
        Document doc = new Document(
                uuidFor("job", job.getId()),
                text,
                Map.of("type", "job", "refId", job.getId()));
        store(doc, "job " + job.getId());
    }

    private void store(Document doc, String label) {
        try {
            vectorStore.add(List.of(doc));
        } catch (Exception e) {
            log.warn("Could not index {}: {}", label, e.getMessage());
        }
    }

    private String uuidFor(String type, Long id) {
        return UUID.nameUUIDFromBytes((type + "-" + id).getBytes(StandardCharsets.UTF_8)).toString();
    }
}