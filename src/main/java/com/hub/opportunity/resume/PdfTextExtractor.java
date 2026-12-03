package com.hub.opportunity.resume;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

@Component
public class PdfTextExtractor {

    private static final int MAX_CHARS = 10000; // same limit as a typed resume

    public String extract(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw bad("Choose a PDF file to upload.");
        }
        String name = file.getOriginalFilename();
        if (name == null || !name.toLowerCase().endsWith(".pdf")) {
            throw bad("Only PDF files are accepted.");
        }

        try {
            byte[] bytes = file.getBytes();
            // A real PDF starts with "%PDF-". The file name alone can be faked.
            if (bytes.length < 5 || !new String(bytes, 0, 5, StandardCharsets.US_ASCII).equals("%PDF-")) {
                throw bad("This file is not a valid PDF.");
            }

            try (PDDocument document = Loader.loadPDF(bytes)) {
                String text = new PDFTextStripper().getText(document)
                        .replaceAll("[ \\t]+", " ")
                        .replaceAll("\\n{3,}", "\n\n")
                        .trim();

                if (text.isBlank()) {
                    throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                            "No readable text found. Use a text-based PDF, not a scanned image.");
                }
                return text.length() > MAX_CHARS ? text.substring(0, MAX_CHARS) : text;
            }
        } catch (IOException e) {
            throw bad("This PDF could not be read. It may be damaged or password protected.");
        }
    }

    private ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}