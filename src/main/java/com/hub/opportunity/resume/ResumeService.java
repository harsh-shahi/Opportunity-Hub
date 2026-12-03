package com.hub.opportunity.resume;

import com.hub.opportunity.ai.VectorIndexService;
import com.hub.opportunity.resume.dto.ResumeRequest;
import com.hub.opportunity.resume.dto.ResumeResponse;
import com.hub.opportunity.user.User;
import com.hub.opportunity.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ResumeService {

    private final ResumeRepository resumeRepository;
    private final UserRepository userRepository;
    private final VectorIndexService vectorIndexService;

    public ResumeResponse create(String email, ResumeRequest request) {
        User user = getUser(email);

        Resume resume = Resume.builder()
                .user(user)
                .content(request.getContent())
                .build();

        Resume saved = resumeRepository.save(resume);
        vectorIndexService.indexResume(saved);
        return toResponse(saved);
    }

    public List<ResumeResponse> findMine(String email) {
        User user = getUser(email);

        return resumeRepository.findByUser(user).stream()
                .map(this::toResponse)
                .toList();
    }

    private User getUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "User not found"));
    }

    private ResumeResponse toResponse(Resume resume) {
        return ResumeResponse.builder()
                .id(resume.getId())
                .content(resume.getContent())
                .createdAt(resume.getCreatedAt())
                .build();
    }
}