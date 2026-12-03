package com.hub.opportunity.matching.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
@AllArgsConstructor
public class CandidateMatch {
    private Long resumeId;
    private String candidateName;
    private String candidateEmail;
    private int score;
}