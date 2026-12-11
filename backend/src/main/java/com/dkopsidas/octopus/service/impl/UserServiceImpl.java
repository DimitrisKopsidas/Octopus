package com.dkopsidas.octopus.service.impl;

import com.dkopsidas.octopus.domain.dto.CreateUserRequestDto;
import com.dkopsidas.octopus.domain.dto.UpdateMeRequestDto;
import com.dkopsidas.octopus.domain.dto.UserResponseDto;
import com.dkopsidas.octopus.domain.entity.AuditAction;
import com.dkopsidas.octopus.domain.entity.DisplayPreference;
import com.dkopsidas.octopus.domain.entity.User;
import com.dkopsidas.octopus.domain.entity.UserRole;
import com.dkopsidas.octopus.exception.InvalidCredentialsException;
import com.dkopsidas.octopus.exception.SimpleException;
import com.dkopsidas.octopus.exception.InvalidUserCodeException;
import com.dkopsidas.octopus.exception.UserAlreadyExistsException;
import com.dkopsidas.octopus.exception.UserNotFoundException;
import com.dkopsidas.octopus.mapper.UserMapper;
import com.dkopsidas.octopus.repository.UserRepository;
import com.dkopsidas.octopus.security.audit.AuditEvent;
import com.dkopsidas.octopus.service.BadgeEvaluationService;
import com.dkopsidas.octopus.service.UserService;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@RequiredArgsConstructor
@Service
public class UserServiceImpl implements UserService {

    private final UserRepository userRepository;
    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;
    private final UserCodeService userCodeService;
    private final ApplicationEventPublisher eventPublisher;
    private final BadgeEvaluationService badgeEvaluationService;

    @Override
    public UserResponseDto getUser(UUID userId) {
        User user = userRepository.findById(userId).filter(User::isActive)
                .orElseThrow(() -> new UserNotFoundException(userId));

        return userMapper.toDto(user);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<UserResponseDto> getUsers(UserRole role, Boolean active, String queryStr, Pageable pageable) {
        Specification<User> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (role != null) {
                predicates.add(cb.equal(root.get("role"), role));
            }
            if (active != null) {
                predicates.add(cb.equal(root.get("active"), active));
            }
            if (queryStr != null && !queryStr.isBlank()) {
                String q = "%" + queryStr.trim().toLowerCase() + "%";
                Predicate usernameMatch = cb.like(cb.lower(root.get("username")), q);
                Predicate displayNameMatch = cb.like(cb.lower(root.get("displayName")), q);
                predicates.add(cb.or(usernameMatch, displayNameMatch));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        return userRepository.findAll(spec, pageable).map(userMapper::toDto);
    }

    @Override
    @Transactional
    public UserResponseDto createUser(CreateUserRequestDto createRequest) {
        String username = createRequest.username().trim();

        if (userRepository.existsByUsernameIgnoreCase(username)) {
            eventPublisher.publishEvent(AuditEvent.failure(
                    null,
                    username,
                    AuditAction.USER_REGISTER_FAILED,
                    "USER",
                    null,
                    "Username already exists: " + username
            ));
            throw new UserAlreadyExistsException(username);
        }

        String userCode = createRequest.userCode();
        boolean usesCode = userCodeService.isPresent(userCode);

        // The code row carries the role it grants, so HELPER and ADMIN
        // registrations follow the exact same path from here on.
        UserRole role = UserRole.STUDENT;
        if (usesCode) {
            role = userCodeService.claim(userCode).orElseGet(() -> {
                eventPublisher.publishEvent(AuditEvent.failure(
                        null,
                        username,
                        AuditAction.USER_REGISTER_FAILED,
                        "USER",
                        null,
                        "Invalid or spent user code"
                ));
                throw new InvalidUserCodeException();
            });
        }

        String passwordHash = passwordEncoder.encode(createRequest.password());

        User user = userMapper.toEntity(createRequest, passwordHash, role);
        User savedUser = userRepository.save(user);

        badgeEvaluationService.recordNewMember(savedUser.getId());

        if (usesCode) {
            userCodeService.assignTo(userCode, savedUser.getId());
        }

        eventPublisher.publishEvent(AuditEvent.success(
                savedUser.getId(),
                savedUser.getUsername(),
                AuditAction.USER_REGISTERED,
                "USER",
                savedUser.getId().toString(),
                "User created with role: " + savedUser.getRole()
        ));

        return userMapper.toDto(savedUser);
    }

    @Override
    @Transactional
    public UserResponseDto deactivateUser(UUID userId) {
        return toggleUserStatus(userId, false, null, null);
    }

    /**
     * Partial update of the caller's own profile: a null field is left untouched,
     * an empty discordName clears it. Kept as one endpoint so the settings form
     * saves everything in a single round trip.
     */
    @Override
    @Transactional
    public UserResponseDto updateMe(UUID userId, UpdateMeRequestDto dto) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException(userId));

        List<String> changes = new ArrayList<>();

        if (dto.year() != null) {
            user.setYear(dto.year());
            changes.add("year to " + dto.year());
        }

        if (dto.discordName() != null) {
            String trimmed = dto.discordName().trim();
            user.setDiscordName(trimmed.isEmpty() ? null : trimmed);
            changes.add(trimmed.isEmpty() ? "cleared discord name" : "discord name to " + trimmed);
        }

        if (dto.displayPreference() != null) {
            user.setDisplayPreference(dto.displayPreference());
            changes.add("display preference to " + dto.displayPreference());
        }

        // Picking Discord without a handle would leave every public surface with
        // nothing to print, so refuse it instead of silently falling back.
        boolean wantsDiscord =
                DisplayPreference.orDefault(user.getDisplayPreference()) == DisplayPreference.DISCORD_NAME;
        if (wantsDiscord && (user.getDiscordName() == null || user.getDiscordName().isBlank())) {
            throw new SimpleException("Set a Discord name before choosing to be shown by it");
        }

        if (changes.isEmpty()) {
            return userMapper.toDto(user);
        }

        User saved = userRepository.save(user);

        eventPublisher.publishEvent(AuditEvent.success(
                user.getId(),
                user.getUsername(),
                AuditAction.USER_UPDATED,
                "USER",
                user.getId().toString(),
                "Updated " + String.join(", ", changes)
        ));

        return userMapper.toDto(saved);
    }

    @Override
    @Transactional
    public void updatePassword(UUID userId, String oldPassword, String newPassword) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException(userId));

        if (!passwordEncoder.matches(oldPassword, user.getPasswordHash())) {
            throw new InvalidCredentialsException("Old password does not match");
        }

        user.setPasswordHash(passwordEncoder.encode(newPassword));
        userRepository.save(user);

        eventPublisher.publishEvent(AuditEvent.success(
                user.getId(),
                user.getUsername(),
                AuditAction.USER_UPDATED,
                "USER",
                user.getId().toString(),
                "Password updated"
        ));
    }

    private void checkCanManage(UUID actorId, User target, UserRole newRole) {
        boolean actorIsSuperAdmin = actorId != null
                && userRepository.findById(actorId).map(User::isSuperAdmin).orElse(false);
        boolean touchesAdmin = target.getRole() == UserRole.ADMIN || newRole == UserRole.ADMIN;
        if (target.isSuperAdmin() || (touchesAdmin && !actorIsSuperAdmin)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed to manage this user");
        }
    }

    @Override
    @Transactional
    public UserResponseDto updateUserRole(UUID userId, UserRole role, UUID actorId, String actorUsername) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException(userId));

        checkCanManage(actorId, user, role);

        UserRole oldRole = user.getRole();
        user.setRole(role);
        User saved = userRepository.save(user);

        eventPublisher.publishEvent(AuditEvent.success(
                actorId != null ? actorId : user.getId(),
                actorUsername != null ? actorUsername : user.getUsername(),
                AuditAction.USER_ROLE_CHANGED,
                "USER",
                user.getId().toString(),
                "Changed role for @" + user.getUsername() + " from " + oldRole + " to " + role
        ));

        return userMapper.toDto(saved);
    }

    @Override
    @Transactional
    public UserResponseDto toggleUserStatus(UUID userId, Boolean active, UUID actorId, String actorUsername) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new UserNotFoundException(userId));
        checkCanManage(actorId, user, null);

        user.setActive(active);
        User saved = userRepository.save(user);

        eventPublisher.publishEvent(AuditEvent.success(
                actorId != null ? actorId : user.getId(),
                actorUsername != null ? actorUsername : user.getUsername(),
                active ? AuditAction.USER_UPDATED : AuditAction.USER_DEACTIVATED,
                "USER",
                user.getId().toString(),
                active ? "Reactivated user account @" + user.getUsername() : "Deactivated user account @" + user.getUsername()
        ));

        return userMapper.toDto(saved);
    }

    public Long countActiveUsers(){
        return userRepository.countByActiveTrue();
    }
}
