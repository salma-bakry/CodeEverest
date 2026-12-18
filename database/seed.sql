-- Fake sample data only
INSERT IGNORE INTO roles (name) VALUES
  ('student'), ('content_author'), ('administrator');

INSERT IGNORE INTO programming_languages (name) VALUES
  ('Python'), ('JavaScript'), ('C++'), ('HTML & CSS');

  -- ===== Member 3: sample challenges and test cases =====

INSERT INTO challenges (language_id, title, instructions, difficulty, kind, starter_code, example_input, example_output, xp_reward, status)
SELECT (SELECT id FROM programming_languages WHERE name = 'JavaScript'),
       'Greet the user',
       'Write a function greet(name) that returns the text "Hello, " followed by the name.',
       'easy', 'practice',
       'function greet(name) {\n  // TODO: return "Hello, " followed by the name\n}\n',
       'greet("World")', 'Hello, World', 20, 'published'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM challenges WHERE title = 'Greet the user');

INSERT INTO challenges (language_id, title, instructions, difficulty, kind, starter_code, example_input, example_output, xp_reward, status)
SELECT (SELECT id FROM programming_languages WHERE name = 'JavaScript'),
       'Sum of a list',
       'Write a function sumList(numbers) that returns the total of all numbers in the array. An empty array returns 0.',
       'medium', 'practice',
       'function sumList(numbers) {\n  // TODO: add up every number and return the total\n}\n',
       'sumList([1, 2, 3, 4])', '10', 30, 'published'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM challenges WHERE title = 'Sum of a list');

INSERT INTO challenges (language_id, title, instructions, difficulty, kind, starter_code, example_input, example_output, xp_reward, status)
SELECT (SELECT id FROM programming_languages WHERE name = 'JavaScript'),
       'Even or odd',
       'Write a function isEven(n) that returns true when n is even and false when it is odd.',
       'easy', 'practice',
       'function isEven(n) {\n  // TODO: return true if n is even, otherwise false\n}\n',
       'isEven(4)', 'true', 20, 'published'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM challenges WHERE title = 'Even or odd');

-- Test cases: input_text is a JavaScript call, expected_output is its result as text
INSERT INTO test_cases (challenge_id, input_text, expected_output, is_hidden)
SELECT c.id, v.input_text, v.expected_output, v.is_hidden
FROM challenges c
JOIN (SELECT 'greet("World")' AS input_text, 'Hello, World' AS expected_output, FALSE AS is_hidden
      UNION ALL SELECT 'greet("Sam")', 'Hello, Sam', FALSE
      UNION ALL SELECT 'greet("")', 'Hello, ', TRUE) v
WHERE c.title = 'Greet the user'
  AND NOT EXISTS (SELECT 1 FROM test_cases t WHERE t.challenge_id = c.id);

INSERT INTO test_cases (challenge_id, input_text, expected_output, is_hidden)
SELECT c.id, v.input_text, v.expected_output, v.is_hidden
FROM challenges c
JOIN (SELECT 'sumList([1, 2, 3, 4])' AS input_text, '10' AS expected_output, FALSE AS is_hidden
      UNION ALL SELECT 'sumList([])', '0', FALSE
      UNION ALL SELECT 'sumList([-5, 5])', '0', TRUE) v
WHERE c.title = 'Sum of a list'
  AND NOT EXISTS (SELECT 1 FROM test_cases t WHERE t.challenge_id = c.id);

INSERT INTO test_cases (challenge_id, input_text, expected_output, is_hidden)
SELECT c.id, v.input_text, v.expected_output, v.is_hidden
FROM challenges c
JOIN (SELECT 'isEven(4)' AS input_text, 'true' AS expected_output, FALSE AS is_hidden
      UNION ALL SELECT 'isEven(7)', 'false', FALSE
      UNION ALL SELECT 'isEven(0)', 'true', TRUE) v
WHERE c.title = 'Even or odd'
  AND NOT EXISTS (SELECT 1 FROM test_cases t WHERE t.challenge_id = c.id);