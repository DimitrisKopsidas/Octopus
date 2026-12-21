package com.dkopsidas.octopus.service.impl;

import com.dkopsidas.octopus.domain.dto.SettingsInfoResponseDto;
import com.dkopsidas.octopus.domain.entity.ExamType;
import com.dkopsidas.octopus.domain.entity.Answer;
import com.dkopsidas.octopus.domain.entity.AuditAction;
import com.dkopsidas.octopus.domain.entity.Course;
import com.dkopsidas.octopus.domain.entity.Question;
import com.dkopsidas.octopus.domain.entity.User;
import com.dkopsidas.octopus.domain.dto.AnswerRequestDto;
import com.dkopsidas.octopus.domain.dto.CreateQuestionRequestDto;
import com.dkopsidas.octopus.domain.dto.ImportQuestionsRequestDto;
import com.dkopsidas.octopus.domain.dto.ImportQuestionsResponseDto;
import com.dkopsidas.octopus.domain.dto.QuestionResponseDto;
import com.dkopsidas.octopus.domain.dto.UpdateQuestionRequestDto;
import com.dkopsidas.octopus.exception.CorrectAnswerCountException;
import com.dkopsidas.octopus.exception.CourseNotFoundException;
import com.dkopsidas.octopus.exception.QuestionImportException;
import com.dkopsidas.octopus.exception.QuestionNotFoundException;
import com.dkopsidas.octopus.exception.SimpleException;
import com.dkopsidas.octopus.mapper.QuestionMapper;
import com.dkopsidas.octopus.repository.CourseRepository;
import com.dkopsidas.octopus.repository.QuestionRepository;
import com.dkopsidas.octopus.repository.UserRepository;
import com.dkopsidas.octopus.service.BadgeEvaluationService;
import com.dkopsidas.octopus.service.QuestionService;
import lombok.RequiredArgsConstructor;
import com.dkopsidas.octopus.security.audit.AuditEvent;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Transactional at class level on purpose. spring.jpa.open-in-view is disabled,
 * so without a transaction the persistence context closes the moment a
 * repository call returns — and QuestionMapper then reads question.getAnswers()
 * and question.getCourse(), both lazy, which threw LazyInitializationException
 * on every read endpoint here.
 */
@RequiredArgsConstructor
@Service
@Transactional
public class QuestionServiceImpl implements QuestionService {

    private final QuestionRepository questionRepository;
    private final CourseRepository courseRepository;
    private final UserRepository userRepository;
    private final QuestionMapper questionMapper;
    private final ImageService imageService;
    private final ApplicationEventPublisher eventPublisher;
    private final BadgeEvaluationService badgeEvaluationService;

    @Override
    public QuestionResponseDto createQuestion(CreateQuestionRequestDto createRequest) {
        Course courseFromDto = courseRepository.findById(createRequest.courseId())
                .orElseThrow(() -> new CourseNotFoundException(createRequest.courseId()));

        Jwt jwt = (Jwt) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        User userRef = userRepository.getReferenceById(UUID.fromString(jwt.getSubject()));

        Question question = questionMapper.toEntity(createRequest, courseFromDto);
        question.setCreatedBy(userRef);

        checkCorrectAnswerCount(question);

        Question saved = questionRepository.save(question);
        badgeEvaluationService.evaluateQuestionMilestones(userRef.getId());

        eventPublisher.publishEvent(AuditEvent.success(
                null,
                null,
                AuditAction.QUESTION_CREATED,
                "QUESTION",
                saved.getId().toString(),
                "Created question " + describe(saved)
        ));

        return questionMapper.toDto(saved);
    }

    /**
     * Bulk import for one course. Validates the whole file first and writes
     * nothing if any entry is unusable, so a rejected upload never leaves the
     * course half-imported.
     * <p>
     * Duplicates:
     * - Within the file: rejected with an error;
     * - Against existing questions of this course: silently skipped and
     *   reported in the response summary.
     */
    @Override
    public ImportQuestionsResponseDto importQuestions(Long courseId, ImportQuestionsRequestDto requestDto) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new CourseNotFoundException(courseId));

        List<ImportQuestionsRequestDto.ImportedQuestion> entries = requestDto.questions();
        if (entries == null || entries.isEmpty()) {
            throw new QuestionImportException(List.of("The file contains no questions"));
        }

        List<String> problems = new ArrayList<>();
        Set<String> seenInFile = new LinkedHashSet<>();

        for (int i = 0; i < entries.size(); i++) {
            ImportQuestionsRequestDto.ImportedQuestion entry = entries.get(i);
            String position = "Question #" + (i + 1) + (entry.title() != null ? " (\"" + preview(entry.title()) + "\")" : "");

            if (entry.title() == null || entry.title().trim().isEmpty()) {
                problems.add(position + ": title is missing or empty");
            }
            if (entry.answers() == null || entry.answers().size() < 2) {
                problems.add(position + ": must have at least 2 answers");
            } else {
                long correct = entry.answers().stream()
                        .filter(a -> Boolean.TRUE.equals(a.isCorrect()))
                        .count();
                if (correct == 0) {
                    problems.add(position + ": has no correct answer marked");
                }
                for (int aIdx = 0; aIdx < entry.answers().size(); aIdx++) {
                    AnswerRequestDto a = entry.answers().get(aIdx);
                    if (a.title() == null || a.title().trim().isEmpty()) {
                        problems.add(position + ", answer #" + (aIdx + 1) + ": title is empty");
                    }
                }
            }
            if (!seenInFile.add(normalise(entry.title()))) {
                problems.add(position + ": appears more than once in the file");
            }
        }

        if (!problems.isEmpty()) {
            throw new QuestionImportException(problems);
        }

        Set<String> existingTitles = questionRepository.findTitlesByCourseId(courseId).stream()
                .map(this::normalise)
                .collect(java.util.stream.Collectors.toCollection(LinkedHashSet::new));

        Jwt jwt = (Jwt) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        User userRef = userRepository.getReferenceById(UUID.fromString(jwt.getSubject()));

        List<Question> toSave = new ArrayList<>();
        List<String> skipped = new ArrayList<>();

        for (ImportQuestionsRequestDto.ImportedQuestion entry : entries) {
            if (existingTitles.contains(normalise(entry.title()))) {
                skipped.add(entry.title().trim());
                continue;
            }

            CreateQuestionRequestDto asCreate = new CreateQuestionRequestDto(
                    entry.title().trim(),
                    entry.imageUrl(),
                    entry.answers(),
                    courseId,
                    entry.examType()
            );

            Question question = questionMapper.toEntity(asCreate, course);
            question.setCreatedBy(userRef);
            toSave.add(question);
        }

        List<Question> saved = questionRepository.saveAll(toSave);
        badgeEvaluationService.evaluateQuestionMilestones(userRef.getId());

        eventPublisher.publishEvent(AuditEvent.success(
                null,
                null,
                AuditAction.QUESTION_CREATED,
                // resourceId εδώ είναι το μάθημα, όχι μία ερώτηση: το import
                // αφορά ολόκληρο το course, οπότε το resourceType πρέπει να το λέει.
                "COURSE",
                courseId.toString(),
                "Imported " + saved.size() + " question(s) into course \"" + course.getName()
                        + "\" (#" + courseId + ")"
                        + (skipped.isEmpty() ? "" : ", skipped " + skipped.size() + " duplicate(s)")
        ));

        return new ImportQuestionsResponseDto(saved.size(), skipped.size(), skipped);
    }

    private User currentUserRefOrNull() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof Jwt jwt && jwt.getSubject() != null) {
            return userRepository.getReferenceById(UUID.fromString(jwt.getSubject()));
        }
        return null;
    }

    private String normalise(String title) {
        return title == null ? "" : title.trim().toLowerCase();
    }

    private String preview(String title) {
        if (title == null) return "";
        String trimmed = title.trim();
        return trimmed.length() <= 60 ? trimmed : trimmed.substring(0, 57) + "...";
    }

    @Override
    public List<QuestionResponseDto> listQuestions(Long courseId) {
        return questionMapper.toDto(questionRepository.findAllByCourseIdAndIsActiveTrue(courseId));
    }

    @Override
    public QuestionResponseDto updateQuestion(Long questionId, UpdateQuestionRequestDto updateRequest) {
        Question question = questionRepository.findById(questionId).
                orElseThrow(() -> new QuestionNotFoundException(questionId));
        Question questionFromDto = questionMapper.toEntity(updateRequest);

        checkCorrectAnswerCount(questionFromDto);

        String oldTitle = question.getTitle() == null ? "" : question.getTitle().trim();
        String newTitle = questionFromDto.getTitle() == null ? "" : questionFromDto.getTitle().trim();
        String oldImageUrl = question.getImageUrl();
        String newImageUrl = questionFromDto.getImageUrl();
        ExamType oldExamType = question.getExamType();
        ExamType newExamType = updateRequest.examType() != null ? updateRequest.examType() : oldExamType;

        List<Answer> oldActive = question.getActiveAnswers();
        List<Answer> newAnswers = questionFromDto.getAnswers();
        Set<String> oldCorrectSet = oldActive.stream()
                .filter(Answer::getIsCorrect)
                .map(a -> normalise(a.getTitle()))
                .collect(Collectors.toSet());
        Set<String> newCorrectSet = newAnswers.stream()
                .filter(Answer::getIsCorrect)
                .map(a -> normalise(a.getTitle()))
                .collect(Collectors.toSet());
        Set<String> oldAllSet = oldActive.stream()
                .map(a -> normalise(a.getTitle()) + "|" + a.getIsCorrect())
                .collect(Collectors.toSet());
        Set<String> newAllSet = newAnswers.stream()
                .map(a -> normalise(a.getTitle()) + "|" + a.getIsCorrect())
                .collect(Collectors.toSet());

        boolean correctChanged = !oldCorrectSet.equals(newCorrectSet);
        boolean anyChanged = correctChanged
                || !Objects.equals(oldTitle, newTitle)
                || !Objects.equals(oldImageUrl, newImageUrl)
                || !Objects.equals(oldExamType, newExamType)
                || !oldAllSet.equals(newAllSet);

        question.setTitle(questionFromDto.getTitle());
        question.setImageUrl(questionFromDto.getImageUrl());
        question.replaceAnswers(newAnswers);
        if (updateRequest.examType() != null) {
            question.setExamType(updateRequest.examType());
        }

        if (anyChanged) {
            question.setLastEditedAt(Instant.now());
            question.setLastEditedBy(currentUserRefOrNull());
            if (correctChanged) {
                question.setLastChangeType("ANSWER_CHANGED");
                question.setLastChangeNote("Άλλαξε η σωστή απάντηση.");
            } else {
                question.setLastChangeType("UPDATED");
                question.setLastChangeNote("Ενημερώθηκε η εκφώνηση ή οι επιλογές της ερώτησης.");
            }
        }

        Question saved = questionRepository.save(question);

        eventPublisher.publishEvent(AuditEvent.success(
                null,
                null,
                AuditAction.QUESTION_UPDATED,
                "QUESTION",
                saved.getId().toString(),
                "Updated question " + describe(saved)
                        + ", answers: " + saved.getActiveAnswers().size()
        ));

        return questionMapper.toDto(saved);
    }

    @Override
    public QuestionResponseDto deactivateQuestion(Long questionId) {
        Question question = questionRepository.findById(questionId).
                orElseThrow(() -> new QuestionNotFoundException(questionId));

        question.setIsActive(false);
        Question saved = questionRepository.save(question);

        eventPublisher.publishEvent(AuditEvent.success(
                null,
                null,
                AuditAction.QUESTION_DEACTIVATED,
                "QUESTION",
                saved.getId().toString(),
                "Deactivated question " + describe(saved)
        ));

        return questionMapper.toDto(saved);
    }

    @Override
    public SettingsInfoResponseDto listSettingsInfo(Long courseId, ExamType examType) {
        Course courseFromDto = courseRepository.findById(courseId).orElseThrow(() -> new CourseNotFoundException(courseId));

        return new SettingsInfoResponseDto(
                examType == null
                        ? questionRepository.countByCourseIdAndIsActiveTrue(courseId)
                        : questionRepository.countByCourseIdAndExamTypeAndIsActiveTrue(courseId, examType),
                courseFromDto.getQuestionSetSize(),
                courseFromDto.getDefaultTimerMinutes()
        );
    }

    public List<QuestionResponseDto> listQuestionsBySetNum(Long courseId, Integer setNum) {
        Course courseFromDto = courseRepository.findById(courseId)
                .orElseThrow(() -> new CourseNotFoundException(courseId));

        int setSize = courseFromDto.getQuestionSetSize();
        int fromIndex = setNum * setSize;

        List<Question> allQuestions = questionRepository.findAllByCourseIdAndIsActiveTrue(courseId);

        if (fromIndex >= allQuestions.size()) {
            throw new SimpleException("Set number " + setNum + " does not exist for this course");
        }

        int toIndex = Math.min(fromIndex + setSize, allQuestions.size());

        return questionMapper.toDto(scrambleQuestions(allQuestions.subList(fromIndex, toIndex)));
    }

    @Override
    public List<QuestionResponseDto> listQuestionsByRandomCount(Long courseId, Integer randomCount) {
        Course courseFromDto = courseRepository.findById(courseId)
                .orElseThrow(() -> new CourseNotFoundException(courseId));

        List<Question> allQuestions = questionRepository.findAllByCourseIdAndIsActiveTrue(courseId);

        if (randomCount > allQuestions.size())
            throw new SimpleException("Random count: " + randomCount + " exceeds the total question count for this course");

        allQuestions = scrambleQuestions(allQuestions);

        return questionMapper.toDto(allQuestions.subList(0, randomCount));
    }

    public QuestionResponseDto uploadImage(Long questionId, MultipartFile file) throws IOException {
        Question question = questionRepository.findById(questionId)
                .orElseThrow(() -> new QuestionNotFoundException(questionId));

        String imageUrl = imageService.saveImage(questionId, file);
        question.setImageUrl(imageUrl);
        Question saved = questionRepository.save(question);

        eventPublisher.publishEvent(AuditEvent.success(
                null,
                null,
                AuditAction.QUESTION_IMAGE_UPLOADED,
                "QUESTION",
                saved.getId().toString(),
                "Uploaded image for question " + describe(saved)
        ));

        return questionMapper.toDto(saved);
    }

    public QuestionResponseDto deleteImage(Long questionId) throws IOException {
        Question question = questionRepository.findById(questionId)
                .orElseThrow(() -> new QuestionNotFoundException(questionId));

        imageService.deleteImage(questionId);
        question.setImageUrl(null);
        Question saved = questionRepository.save(question);

        eventPublisher.publishEvent(AuditEvent.success(
                null,
                null,
                AuditAction.QUESTION_IMAGE_DELETED,
                "QUESTION",
                saved.getId().toString(),
                "Deleted image for question " + describe(saved)
        ));

        return questionMapper.toDto(saved);
    }

    /**
     * Η ταυτότητα μιας ερώτησης όπως θέλει να τη δει ο admin στο audit log:
     * τίτλος + σε ποιο μάθημα ανήκει. Χωρίς αυτό, ένα "Updated question"
     * χρειάζεται χειροκίνητο ψάξιμο στη βάση για να σημαίνει κάτι.
     * <p>
     * Ο τίτλος κόβεται στους 120 χαρακτήρες: το πεδίο details είναι TEXT, αλλά
     * μια γραμμή 510 χαρακτήρων κάνει τη λίστα των logs αδιάβαστη.
     */
    private String describe(Question question) {
        String title = question.getTitle() == null ? "" : question.getTitle();
        if (title.length() > 120) {
            title = title.substring(0, 117) + "...";
        }
        Course course = question.getCourse();
        String courseLabel = course == null
                ? "unknown course"
                : "\"" + course.getName() + "\" (#" + course.getId() + ")";
        return "\"" + title + "\" (#" + question.getId() + ") in course " + courseLabel;
    }

    private void checkCorrectAnswerCount(Question question) {
        long correctCount = question.getActiveAnswers().stream()
                .filter(Answer::getIsCorrect)
                .count();

        if (correctCount == 0) {
            throw new CorrectAnswerCountException(question.getTitle());
        }
    }

    public List<Question> scrambleQuestions(List<Question> questions) {
        List<Question> scrambled = new ArrayList<>(questions);
        Collections.shuffle(scrambled);
        return scrambled;
    }
}
