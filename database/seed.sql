-- Fake sample data only
INSERT IGNORE INTO roles (name) VALUES
  ('student'), ('content_author'), ('administrator');

INSERT IGNORE INTO programming_languages (name) VALUES
  ('Python'), ('JavaScript'), ('C++'), ('HTML & CSS');
INSERT IGNORE INTO users (role_id, full_name, email, password_hash) VALUES
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 01', 'test.student01@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 02', 'test.student02@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 03', 'test.student03@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 04', 'test.student04@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 05', 'test.student05@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 06', 'test.student06@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 07', 'test.student07@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 08', 'test.student08@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 09', 'test.student09@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 10', 'test.student10@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 11', 'test.student11@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 12', 'test.student12@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 13', 'test.student13@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 14', 'test.student14@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 15', 'test.student15@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 16', 'test.student16@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 17', 'test.student17@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 18', 'test.student18@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 19', 'test.student19@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 20', 'test.student20@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 21', 'test.student21@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 22', 'test.student22@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 23', 'test.student23@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 24', 'test.student24@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.'),
  ((SELECT id FROM roles WHERE name = 'student'), 'Test Student 25', 'test.student25@example.com', '$2b$10$JEKLdJA6q7ap991sF0qXW.SNX0GsTcC3o8Q6PvK7JhvJiG0AJ/rP.');