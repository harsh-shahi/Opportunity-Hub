package com.hub.opportunity.matching;

import com.hub.opportunity.job.Job;
import com.hub.opportunity.job.JobRepository;
import com.hub.opportunity.matching.dto.CandidateMatch;
import com.hub.opportunity.matching.dto.MatchResult;
import com.hub.opportunity.resume.Resume;
import com.hub.opportunity.resume.ResumeRepository;
import com.hub.opportunity.user.User;
import com.hub.opportunity.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import com.hub.opportunity.job.Job;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.ai.document.Document;

@Service
@RequiredArgsConstructor
public class MatchService {

    private final VectorStore vectorStore;
    private final ResumeRepository resumeRepository;
    private final JobRepository jobRepository;
    private final UserRepository userRepository;


    public List<CandidateMatch> forJob(String email, Long jobId) {
        User recruiter = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        // 404 (not 403) if the job is not yours: we do not reveal that it exists
        Job job = jobRepository.findByIdAndRecruiter(jobId, recruiter)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Job not found"));

        SearchRequest request = SearchRequest.builder()
                .query(job.getTitle() + "\n" + job.getDescription())
                .topK(10)
                .filterExpression("type == 'resume'")
                .build();

        Map<Long, Double> scoreByResume = new LinkedHashMap<>();
        for (Document doc : vectorStore.similaritySearch(request)) {
            long resumeId = ((Number) doc.getMetadata().get("refId")).longValue();
            scoreByResume.put(resumeId, doc.getScore());
        }
        if (scoreByResume.isEmpty()) {
            return List.of();
        }

        Map<Long, Resume> resumes = resumeRepository
                .findAllWithUserByIdIn(new ArrayList<>(scoreByResume.keySet()))
                .stream()
                .collect(Collectors.toMap(Resume::getId, r -> r));

        Set<Long> seenCandidates = new HashSet<>();
        List<CandidateMatch> result = new ArrayList<>();
        for (Map.Entry<Long, Double> entry : scoreByResume.entrySet()) {
            Resume resume = resumes.get(entry.getKey());
            if (resume == null || !seenCandidates.add(resume.getUser().getId())) {
                continue; // resume deleted, or this candidate already listed with a better score
            }
            result.add(CandidateMatch.builder()
                    .resumeId(resume.getId())
                    .candidateName(resume.getUser().getFullName())
                    .candidateEmail(resume.getUser().getEmail())
                    .score((int) Math.round(entry.getValue() * 100))
                    .build());
        }
        return result;
    }

    public List<MatchResult> forCandidate(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        Resume resume = resumeRepository.findFirstByUserOrderByCreatedAtDesc(user)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Upload a resume first"));

        SearchRequest request = SearchRequest.builder()
                .query(resume.getContent())
                .topK(5)
                .filterExpression("type == 'job'")
                .build();

        List<Document> hits = vectorStore.similaritySearch(request);
        if (hits.isEmpty()) {
            return List.of();
        }

        List<Long> ids = hits.stream()
                .map(doc -> ((Number) doc.getMetadata().get("refId")).longValue())
                .toList();

        Map<Long, Job> jobsById = jobRepository.findAllWithRecruiterByIdIn(ids).stream()
                .collect(Collectors.toMap(Job::getId, Function.identity()));

        List<MatchResult> results = new ArrayList<>();
        for (Document doc : hits) {
            long jobId = ((Number) doc.getMetadata().get("refId")).longValue();
            Job job = jobsById.get(jobId);
            if (job == null) {
                continue;
            }
            double score = doc.getScore() == null ? 0 : doc.getScore();

            results.add(MatchResult.builder()
                    .jobId(job.getId())
                    .title(job.getTitle())
                    .location(job.getLocation())
                    .recruiterName(job.getRecruiter().getFullName())
                    .score((int) Math.round(score * 100))
                    .build());
        }
        return results;
    }
}
