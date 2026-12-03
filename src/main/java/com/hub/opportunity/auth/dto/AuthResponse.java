package com.hub.opportunity.auth.dto;

import com.hub.opportunity.user.Role;
import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class AuthResponse {
    private String token;
    private String email;
    private Role role;
}
