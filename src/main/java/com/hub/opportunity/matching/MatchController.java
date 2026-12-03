package com.hub.opportunity.matching;

import com.hub.opportunity.matching.dto.CandidateMatch;
import com.hub.opportunity.matching.dto.ExplanationResponse;
import com.hub.opportunity.matching.dto.MatchResult;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.core.Authentication;
import java.util.List;

@RestController
@RequestMapping("/api/matches")
@RequiredArgsConstructor
public class MatchController {

    private final MatchService matchService;
    private final ExplanationService explanationService;

    @GetMapping("/for-me")
    public ResponseEntity<List<MatchResult>> forMe(Authentication authentication) {
        return ResponseEntity.ok(matchService.forCandidate(authentication.getName()));
    }
    @GetMapping("/explain/{jobId}")
    public ResponseEntity<ExplanationResponse> explain(@PathVariable Long jobId,
                                                       Authentication authentication) {

        return ResponseEntity.ok(explanationService.explain(authentication.getName(), jobId));
    }

    @GetMapping("/for-job/{jobId}")
    public ResponseEntity<List<CandidateMatch>> forJob(@PathVariable Long jobId,
                                                       Authentication authentication) {
        return ResponseEntity.ok(matchService.forJob(authentication.getName(), jobId));
    }
}
