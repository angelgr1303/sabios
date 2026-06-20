-- LOCAL demo seed: UEFA Champions League (CL) so the Champions league (invite
-- 3S391Z) is testable for multi-competition coexistence (chips + scoping).
-- RUN WITH: mysql --default-character-set=utf8mb4 (accents). Idempotent.
SET NAMES utf8mb4;

SET @T   = 'c1f00000-0000-4000-8000-000000000000'; -- CL tournament
SET @LIG = 'd9556acf-7d3b-496d-82b5-fc1d7cdc792c'; -- Champions league
SET @PABLO='02631404-c853-4f4b-ab65-9673874bc46a';
SET @LAURA='06c9c88c-df87-44a5-88ab-d947a988d512';
SET @DAVID='097397a9-79d7-410f-a0a3-b03c4867698f';
SET @SOFIA='0fd59db4-a8de-466d-adb2-90242841086b';

-- Tournament (league_ko format → club rules/types, knockout-capable).
INSERT INTO tournament (id, created_at, updated_at, version, current_stage, end_date, external_id, name, start_date, competition_code, format)
VALUES (@T, NOW(), NOW(), 0, 'pre', '2026-05-31', 2001, 'UEFA Champions League', '2025-09-16', 'CL', 'league_ko')
ON DUPLICATE KEY UPDATE name=VALUES(name), format='league_ko', competition_code='CL', updated_at=NOW();

-- Teams (12) — distinct CL rows (own tournament_id). external_id 910001+.
DELETE FROM player WHERE external_id BETWEEN 930001 AND 930099;
DELETE FROM match_ WHERE competition_code='CL';
DELETE FROM team  WHERE external_id BETWEEN 910001 AND 910099;
INSERT INTO team (id, created_at, updated_at, version, code, crest_url, external_id, group_key, name, tournament_id) VALUES
('c1f00000-0000-4000-8000-000000000001',NOW(),NOW(),0,'RMA','https://crests.football-data.org/86.png',910001,NULL,'Real Madrid CF',@T),
('c1f00000-0000-4000-8000-000000000002',NOW(),NOW(),0,'MCI','https://crests.football-data.org/65.png',910002,NULL,'Manchester City FC',@T),
('c1f00000-0000-4000-8000-000000000003',NOW(),NOW(),0,'BAY','https://crests.football-data.org/5.png',910003,NULL,'FC Bayern München',@T),
('c1f00000-0000-4000-8000-000000000004',NOW(),NOW(),0,'PSG','https://crests.football-data.org/524.png',910004,NULL,'Paris Saint-Germain FC',@T),
('c1f00000-0000-4000-8000-000000000005',NOW(),NOW(),0,'LIV','https://crests.football-data.org/64.png',910005,NULL,'Liverpool FC',@T),
('c1f00000-0000-4000-8000-000000000006',NOW(),NOW(),0,'INT','https://crests.football-data.org/108.png',910006,NULL,'FC Internazionale Milano',@T),
('c1f00000-0000-4000-8000-000000000007',NOW(),NOW(),0,'ARS','https://crests.football-data.org/57.png',910007,NULL,'Arsenal FC',@T),
('c1f00000-0000-4000-8000-000000000008',NOW(),NOW(),0,'FCB','https://crests.football-data.org/81.png',910008,NULL,'FC Barcelona',@T),
('c1f00000-0000-4000-8000-000000000009',NOW(),NOW(),0,'B04','https://crests.football-data.org/3.png',910009,NULL,'Bayer 04 Leverkusen',@T),
('c1f00000-0000-4000-8000-000000000010',NOW(),NOW(),0,'ATM','https://crests.football-data.org/78.png',910010,NULL,'Club Atlético de Madrid',@T),
('c1f00000-0000-4000-8000-000000000011',NOW(),NOW(),0,'BVB','https://crests.football-data.org/4.png',910011,NULL,'Borussia Dortmund',@T),
('c1f00000-0000-4000-8000-000000000012',NOW(),NOW(),0,'NAP','https://crests.football-data.org/113.png',910012,NULL,'SSC Napoli',@T);

SET @RMA='c1f00000-0000-4000-8000-000000000001'; SET @MCI='c1f00000-0000-4000-8000-000000000002';
SET @BAY='c1f00000-0000-4000-8000-000000000003'; SET @PSG='c1f00000-0000-4000-8000-000000000004';
SET @LIV='c1f00000-0000-4000-8000-000000000005'; SET @INT='c1f00000-0000-4000-8000-000000000006';
SET @ARS='c1f00000-0000-4000-8000-000000000007'; SET @FCB='c1f00000-0000-4000-8000-000000000008';
SET @B04='c1f00000-0000-4000-8000-000000000009'; SET @ATM='c1f00000-0000-4000-8000-000000000010';
SET @BVB='c1f00000-0000-4000-8000-000000000011'; SET @NAP='c1f00000-0000-4000-8000-000000000012';

-- Players (2 per team, varied positions incl. GKs). external_id 930001+.
INSERT INTO player (id, created_at, updated_at, version, external_id, name, position, team_id, tournament_assists, tournament_goals, active) VALUES
('c3f00000-0000-4000-8000-000000000001',NOW(),NOW(),0,930001,'Kylian Mbappé','Offence',@RMA,4,9,1),
('c3f00000-0000-4000-8000-000000000002',NOW(),NOW(),0,930002,'Jude Bellingham','Midfield',@RMA,5,4,1),
('c3f00000-0000-4000-8000-000000000003',NOW(),NOW(),0,930003,'Erling Haaland','Offence',@MCI,2,11,1),
('c3f00000-0000-4000-8000-000000000004',NOW(),NOW(),0,930004,'Rodri','Midfield',@MCI,3,2,1),
('c3f00000-0000-4000-8000-000000000005',NOW(),NOW(),0,930005,'Harry Kane','Offence',@BAY,6,10,1),
('c3f00000-0000-4000-8000-000000000006',NOW(),NOW(),0,930006,'Joshua Kimmich','Midfield',@BAY,7,1,1),
('c3f00000-0000-4000-8000-000000000007',NOW(),NOW(),0,930007,'Ousmane Dembélé','Offence',@PSG,5,7,1),
('c3f00000-0000-4000-8000-000000000008',NOW(),NOW(),0,930008,'Vitinha','Midfield',@PSG,4,3,1),
('c3f00000-0000-4000-8000-000000000009',NOW(),NOW(),0,930009,'Mohamed Salah','Offence',@LIV,8,9,1),
('c3f00000-0000-4000-8000-000000000010',NOW(),NOW(),0,930010,'Virgil van Dijk','Defence',@LIV,1,2,1),
('c3f00000-0000-4000-8000-000000000011',NOW(),NOW(),0,930011,'Lautaro Martínez','Offence',@INT,3,8,1),
('c3f00000-0000-4000-8000-000000000012',NOW(),NOW(),0,930012,'Nicolò Barella','Midfield',@INT,5,2,1),
('c3f00000-0000-4000-8000-000000000013',NOW(),NOW(),0,930013,'Bukayo Saka','Offence',@ARS,9,6,1),
('c3f00000-0000-4000-8000-000000000014',NOW(),NOW(),0,930014,'Declan Rice','Midfield',@ARS,4,3,1),
('c3f00000-0000-4000-8000-000000000015',NOW(),NOW(),0,930015,'Robert Lewandowski','Offence',@FCB,2,10,1),
('c3f00000-0000-4000-8000-000000000016',NOW(),NOW(),0,930016,'Pedri','Midfield',@FCB,6,2,1),
('c3f00000-0000-4000-8000-000000000017',NOW(),NOW(),0,930017,'Florian Wirtz','Midfield',@B04,8,5,1),
('c3f00000-0000-4000-8000-000000000018',NOW(),NOW(),0,930018,'Jonathan Tah','Defence',@B04,1,1,1),
('c3f00000-0000-4000-8000-000000000019',NOW(),NOW(),0,930019,'Antoine Griezmann','Offence',@ATM,5,6,1),
('c3f00000-0000-4000-8000-000000000020',NOW(),NOW(),0,930020,'Jan Oblak','Goalkeeper',@ATM,0,0,1),
('c3f00000-0000-4000-8000-000000000021',NOW(),NOW(),0,930021,'Serhou Guirassy','Offence',@BVB,2,8,1),
('c3f00000-0000-4000-8000-000000000022',NOW(),NOW(),0,930022,'Gregor Kobel','Goalkeeper',@BVB,0,0,1),
('c3f00000-0000-4000-8000-000000000023',NOW(),NOW(),0,930023,'Romelu Lukaku','Offence',@NAP,3,7,1),
('c3f00000-0000-4000-8000-000000000024',NOW(),NOW(),0,930024,'Alessandro Buongiorno','Defence',@NAP,0,1,1);

-- Matches (6, all SCHEDULED in the future → "pending" → competition chip shows).
INSERT INTO match_ (id, created_at, updated_at, version, away_goals, away_team_id, external_id, home_goals, home_team_id, kickoff_at, matchday, stage, status, winner_team_id, competition_code) VALUES
('c2f00000-0000-4000-8000-000000000001',NOW(),NOW(),0,NULL,@MCI,920001,NULL,@RMA,NOW()+INTERVAL 2 DAY,'MD1','group','scheduled',NULL,'CL'),
('c2f00000-0000-4000-8000-000000000002',NOW(),NOW(),0,NULL,@PSG,920002,NULL,@BAY,NOW()+INTERVAL 2 DAY,'MD1','group','scheduled',NULL,'CL'),
('c2f00000-0000-4000-8000-000000000003',NOW(),NOW(),0,NULL,@INT,920003,NULL,@LIV,NOW()+INTERVAL 3 DAY,'MD1','group','scheduled',NULL,'CL'),
('c2f00000-0000-4000-8000-000000000004',NOW(),NOW(),0,NULL,@FCB,920004,NULL,@ARS,NOW()+INTERVAL 9 DAY,'MD2','group','scheduled',NULL,'CL'),
('c2f00000-0000-4000-8000-000000000005',NOW(),NOW(),0,NULL,@ATM,920005,NULL,@B04,NOW()+INTERVAL 9 DAY,'MD2','group','scheduled',NULL,'CL'),
('c2f00000-0000-4000-8000-000000000006',NOW(),NOW(),0,NULL,@NAP,920006,NULL,@BVB,NOW()+INTERVAL 10 DAY,'MD2','group','scheduled',NULL,'CL');

-- Members: add the 4 rivals to the Champions league (Angel already owner).
DELETE FROM membership WHERE league_id=@LIG AND user_id IN (@PABLO,@LAURA,@DAVID,@SOFIA);
INSERT INTO membership (id, created_at, updated_at, version, joined_at, league_id, role, status, user_id) VALUES
(UUID(),NOW(),NOW(),0,NOW(),@LIG,'member','active',@PABLO),
(UUID(),NOW(),NOW(),0,NOW(),@LIG,'member','active',@LAURA),
(UUID(),NOW(),NOW(),0,NOW(),@LIG,'member','active',@DAVID),
(UUID(),NOW(),NOW(),0,NOW(),@LIG,'member','active',@SOFIA);

SELECT 'CL SEED OK' s,
 (SELECT COUNT(*) FROM team WHERE tournament_id=@T) teams,
 (SELECT COUNT(*) FROM match_ WHERE competition_code='CL') matches,
 (SELECT COUNT(*) FROM player WHERE external_id BETWEEN 930001 AND 930099) players,
 (SELECT COUNT(*) FROM membership WHERE league_id=@LIG) members;
