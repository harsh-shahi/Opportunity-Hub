package com.hub.opportunity.job;

import com.hub.opportunity.job.dto.JobRequest;
import com.hub.opportunity.job.dto.JobResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/jobs")
@RequiredArgsConstructor
public class JobController {

    private final JobService jobService;

    @PostMapping
    public ResponseEntity<JobResponse> create(@Valid @RequestBody JobRequest request,
                                              Authentication authentication) {
        JobResponse response = jobService.create(authentication.getName(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    public ResponseEntity<List<JobResponse>> all() {
        return ResponseEntity.ok(jobService.findAll());
    }

    @GetMapping("/mine")
    public ResponseEntity<List<JobResponse>> mine(Authentication authentication) {
        return ResponseEntity.ok(jobService.findMine(authentication.getName()));
    }
}