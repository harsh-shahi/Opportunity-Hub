package com.hub.opportunity.job.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class JobRequest {
    @NotBlank
    @Size(max = 200)
    private String title;
    @NotBlank
    private String description;
    @Size(max = 200)
    private String Location;
}
