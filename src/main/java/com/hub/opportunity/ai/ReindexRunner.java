package com.hub.opportunity.ai;

import com.hub.opportunity.job.JobRepository;
import com.hub.opportunity.resume.ResumeRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.reindex-on-startup", havingValue = "true")
public class ReindexRunner implements ApplicationRunner {

    private final ResumeRepository resumeRepository;
    private final JobRepository jobRepository;
    private final VectorIndexService vectorIndexService;

    @Override
    public void run(ApplicationArguments args) {
        resumeRepository.findAll().forEach(vectorIndexService::indexResume);
        jobRepository.findAll().forEach(vectorIndexService::indexJob);
        log.info("Re-index finished");
    }
}