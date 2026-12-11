package com.dkopsidas.octopus.service.v2.impl;

import com.dkopsidas.octopus.domain.dto.v2.*;
import com.dkopsidas.octopus.service.v2.QuizService;
import com.dkopsidas.octopus.domain.entity.Answer;
import com.dkopsidas.octopus.domain.entity.AuditAction;
import com.dkopsidas.octopus.domain.entity.Course;
import com.dkopsidas.octopus.domain.entity.ExamType;
import com.dkopsidas.octopus.domain.entity.Question;
import com.dkopsidas.octopus.domain.entity.Quiz;
import com.dkopsidas.octopus.domain.entity.QuizQuestion;
import com.dkopsidas.octopus.repository.AnswerRepository;
import com.dkopsidas.octopus.repository.CourseRepository;
import com.dkopsidas.octopus.repository.QuestionRepository;
import com.dkopsidas.octopus.repository.QuizRepository;
import com.dkopsidas.octopus.security.audit.AuditEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@RequiredArgsConstructor
@Service
public class QuizServiceImpl implements QuizService {

    private final QuizRepository quizRepository;
    private final CourseRepository courseRepository;
    private final QuestionRepository questionRepository;
    private final AnswerRepository answerRepository;
    private final ApplicationEventPublisher eventPublisher;

    @Override
    @Transactional
    public QuizResponseDto createQuiz(QuizRequestDto dto) {
        QuizResponseDto created = create(dto);
        eventPublisher.publishEvent(AuditEvent.success(
                null,
                null,
                AuditAction.QUIZ_CREATED,
                "QUIZ",
                created.id().toString(),
                "Created " + describe(created)
        ));
        return created;
    }

    private QuizResponseDto create(QuizRequestDto dto) {
        Course course = courseRepository.findById(dto.courseId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Course not found"));

        if (quizRepository.existsByCourseIdAndExamTypeAndSetNum(course.getId(), dto.examType(), dto.setNum())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This set already exists");
        }

        Quiz quiz = new Quiz();
        quiz.setCourse(course);
        quiz.setExamType(dto.examType());
        quiz.setSetNum(dto.setNum());
        quiz.replaceQuestions(loadValidQuestions(dto));
        Quiz saved = quizRepository.save(quiz);

        return new QuizResponseDto(saved.getId(), course.getId(), saved.getExamType(), saved.getSetNum(),
                saved.getQuestions().size(), saved.getUpdated());
    }

    @Override
    @Transactional(readOnly = true)
    public List<QuizResponseDto> listQuizzes(Long courseId) {
        return quizRepository.findListByCourseId(courseId);
    }

    @Override
    @Transactional(readOnly = true)
    public QuizDetailDto getQuiz(UUID quizId) {
        Quiz quiz = quizRepository.findById(quizId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Quiz not found"));
        List<Question> questions = quizRepository.findActiveQuestions(quizId);
        Map<Long, List<Answer>> answers = answerRepository
                .findByQuestionIdInAndActiveTrueOrderByIdAsc(questions.stream().map(Question::getId).toList())
                .stream()
                .collect(Collectors.groupingBy(a -> a.getQuestion().getId()));

        List<QuizQuestionDto> questionDtos = questions.stream()
                .map(q -> new QuizQuestionDto(q.getId(), q.getTitle(), q.getImageUrl(),
                        answers.getOrDefault(q.getId(), List.of()).stream()
                                .map(a -> new QuizAnswerDto(a.getId(), a.getTitle(), a.getIsCorrect()))
                                .toList()))
                .toList();
        return new QuizDetailDto(quiz.getId(), quiz.getCourse().getId(), quiz.getExamType(), quiz.getSetNum(), questionDtos);
    }

    @Override
    @Transactional
    public QuizResponseDto replaceQuiz(UUID quizId, QuizRequestDto dto) {
        Quiz old = quizRepository.findById(quizId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Quiz not found"));
        quizRepository.delete(old);
        // Hibernate runs inserts before deletes, so without this the new row clashes on (course, exam_type, set_num)
        quizRepository.flush();
        QuizResponseDto created = create(dto);
        eventPublisher.publishEvent(AuditEvent.success(
                null,
                null,
                AuditAction.QUIZ_UPDATED,
                "QUIZ",
                created.id().toString(),
                "Updated " + describe(created) + ", replaces quiz " + quizId
        ));
        return created;
    }

    @Override
    @Transactional
    public void deleteQuiz(UUID quizId) {
        Quiz quiz = quizRepository.findById(quizId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Quiz not found"));
        // quiz_questions cascade; past attempts keep their data with quiz_id set to null
        quizRepository.delete(quiz);

        eventPublisher.publishEvent(AuditEvent.success(
                null,
                null,
                AuditAction.QUIZ_DELETED,
                "QUIZ",
                quizId.toString(),
                "Deleted " + quiz.getExamType() + " set #" + quiz.getSetNum()
                        + " in course \"" + quiz.getCourse().getName() + "\" (#" + quiz.getCourse().getId() + ")"
        ));
    }

    @Override
    @Transactional
    public List<QuizResponseDto> generateQuizzes(Long courseId, ExamType examType) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Course not found"));
        int size = course.getQuestionSetSize();
        if (size < 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Course question set size must be at least 1");
        }

        List<Question> notInQuiz = questionRepository.findActiveNotInAnyQuiz(courseId, examType);
        if (notInQuiz.isEmpty()) {
            return List.of();
        }
        List<QuizResponseDto> result = new ArrayList<>();
        int from = 0;
        int setNum = 0;

        // top up the highest set first, so re-runs don't leave a short set behind
        Optional<Quiz> last = quizRepository.findFirstByCourseIdAndExamTypeOrderBySetNumDesc(courseId, examType);
        if (last.isPresent()) {
            Quiz quiz = last.get();
            setNum = quiz.getSetNum();
            int served = quizRepository.findActiveQuestions(quiz.getId()).size();
            int added = Math.min(size - served, notInQuiz.size());
            if (added > 0) {
                List<Question> questions = new ArrayList<>(quiz.getQuestions().stream().map(QuizQuestion::getQuestion).toList());
                questions.addAll(notInQuiz.subList(0, added));
                quiz.replaceQuestions(questions);
                Quiz saved = quizRepository.save(quiz);
                from = added;
                QuizResponseDto dto = new QuizResponseDto(saved.getId(), courseId, examType, saved.getSetNum(),
                        served + added, saved.getUpdated());
                result.add(dto);
                eventPublisher.publishEvent(AuditEvent.success(
                        null,
                        null,
                        AuditAction.QUIZ_UPDATED,
                        "QUIZ",
                        dto.id().toString(),
                        "Topped up " + describe(dto) + " (+" + added + ")"
                ));
            }
        }

        List<Quiz> quizzes = new ArrayList<>();
        for (; from < notInQuiz.size(); from += size) {
            Quiz quiz = new Quiz();
            quiz.setCourse(course);
            quiz.setExamType(examType);
            quiz.setSetNum(++setNum);
            quiz.replaceQuestions(notInQuiz.subList(from, Math.min(from + size, notInQuiz.size())));
            quizzes.add(quiz);
        }
        for (Quiz q : quizRepository.saveAll(quizzes)) {
            QuizResponseDto dto = new QuizResponseDto(q.getId(), courseId, examType, q.getSetNum(),
                    q.getQuestions().size(), q.getUpdated());
            result.add(dto);
            eventPublisher.publishEvent(AuditEvent.success(
                    null,
                    null,
                    AuditAction.QUIZ_CREATED,
                    "QUIZ",
                    dto.id().toString(),
                    "Generated " + describe(dto)
            ));
        }
        return result;
    }

    private String describe(QuizResponseDto quiz) {
        return quiz.examType() + " set #" + quiz.setNum() + " in course #" + quiz.courseId()
                + ", " + quiz.questionCount() + " question(s)";
    }

    /**
     * The dto's questions in its order. 400 if any is missing, duplicated, inactive, or from another course.
     */
    private List<Question> loadValidQuestions(QuizRequestDto dto) {
        List<Long> ids = dto.questionIds();
        if (new HashSet<>(ids).size() != ids.size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duplicate question ids");
        }
        Map<Long, Question> byId = questionRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(Question::getId, Function.identity()));

        List<Question> result = new ArrayList<>(ids.size());
        for (Long id : ids) {
            Question q = byId.get(id);
            // **** Note, ask if this check is needed too q.getExamType() != dto.examType()
            if (q == null || !q.getIsActive() || !q.getCourse().getId().equals(dto.courseId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Question " + id + " is missing, inactive, or not from this course");
            }
            result.add(q);
        }
        return result;
    }
}
