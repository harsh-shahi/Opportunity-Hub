package com.hub.opportunity.matching.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
@AllArgsConstructor
public class MatchResult {
    private Long jobId;
    private String title;
    private String location;
    private String recruiterName;
    private int score;            // 0 to 100
}
