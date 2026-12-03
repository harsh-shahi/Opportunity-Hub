package com.hub.opportunity.job;

import com.hub.opportunity.ai.VectorIndexService;
import com.hub.opportunity.job.dto.JobRequest;
import com.hub.opportunity.job.dto.JobResponse;
import com.hub.opportunity.user.User;
import com.hub.opportunity.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class JobService {

    private final JobRepository jobRepository;
    private final UserRepository userRepository;
    private final VectorIndexService vectorIndexService;

    public JobResponse create(String email, JobRequest request) {
        User recruiter = getUser(email);

        Job job = Job.builder()
                .recruiter(recruiter)
                .title(request.getTitle())
                .description(request.getDescription())
                .location(request.getLocation())
                .build();

        Job saved = jobRepository.save(job);
        vectorIndexService.indexJob(saved);
        return toResponse(saved);
    }

    public List<JobResponse> findAll() {
        return jobRepository.findAllWithRecruiter().stream()
                .map(this::toResponse)
                .toList();
    }

    public List<JobResponse> findMine(String email) {
        User recruiter = getUser(email);
        return jobRepository.findByRecruiter(recruiter).stream()
                .map(this::toResponse)
                .toList();
    }

    private User getUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "User not found"));
    }

    private JobResponse toResponse(Job job) {
        return JobResponse.builder()
                .id(job.getId())
                .title(job.getTitle())
                .description(job.getDescription())
                .location(job.getLocation())
                .recruiterName(job.getRecruiter().getFullName())
                .createdAt(job.getCreatedAt())
                .build();
    }
}