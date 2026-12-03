package com.hub.opportunity.resume;

import ch.qos.logback.classic.spi.CallerData;
import com.hub.opportunity.resume.dto.ResumeRequest;
import com.hub.opportunity.resume.dto.ResumeResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/resumes")
@RequiredArgsConstructor
public class ResumeController {

    private final ResumeService resumeService;
    private final PdfTextExtractor pdfTextExtractor;

    @PostMapping
    public ResponseEntity<ResumeResponse> create(@Valid @RequestBody ResumeRequest request,
                                                 Authentication authentication) {
        ResumeResponse response = resumeService.create(authentication.getName(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/mine")
    public ResponseEntity<List<ResumeResponse>> mine(Authentication authentication) {
        return ResponseEntity.ok(resumeService.findMine(authentication.getName()));
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ResumeResponse> upload(@RequestParam("file") MultipartFile file,
                                                 Authentication authentication) {
        ResumeRequest request = new ResumeRequest();
        request.setContent(pdfTextExtractor.extract(file));
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(resumeService.create(authentication.getName(), request));
    }
}