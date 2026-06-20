-- =====================================================================
-- Sabios — LOCAL demo seed for league "LaLiga" (invite code SNZ7DC)
-- =====================================================================
-- SAFETY: This script is meant to run ONLY against the local Docker MySQL
-- (container `sabios-mysql-dev`, host port 3357). It is idempotent and can
-- be re-run. It mutates ONLY the LaLiga demo league + the PD competition
-- reference data. It never touches the WC tournament or any prod host.
--
-- The guard below ABORTS unless the target demo league exists, so it cannot
-- silently run against an unrelated (e.g. production) database.
-- =====================================================================

SET @LID    = '2448af91-b34a-44f8-8aea-a51078b39280'; -- LaLiga league
SET @PT     = '6812d59c-c6e3-4325-88d1-f459c400c1b7'; -- PD tournament
SET @COMP   = 'PD';

-- --- Safety guard: only proceed on the local demo DB ------------------
SET @ok = (SELECT COUNT(*) FROM league WHERE id=@LID AND invite_code='SNZ7DC' AND name='LaLiga');
-- If @ok <> 1 this SIGNAL aborts the whole script.
DROP PROCEDURE IF EXISTS _seed_guard;
DELIMITER //
CREATE PROCEDURE _seed_guard(IN ok INT)
BEGIN
  IF ok <> 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ABORT: target league SNZ7DC/LaLiga not found — refusing to seed (wrong DB?).';
  END IF;
END//
DELIMITER ;
CALL _seed_guard(@ok);
DROP PROCEDURE _seed_guard;

-- Users
SET @ANGEL = 'c1ebdbb7-f5e0-4c36-b480-d8751a80a550';
SET @PABLO = '02631404-c853-4f4b-ab65-9673874bc46a';
SET @LAURA = '06c9c88c-df87-44a5-88ab-d947a988d512';
SET @DAVID = '097397a9-79d7-410f-a0a3-b03c4867698f';
SET @SOFIA = '0fd59db4-a8de-466d-adb2-90242841086b';

-- Active teams
SET @FCB = 'd0df5759-5cc6-4084-b0f8-674524f5f1d8';
SET @ATL = 'fa03d797-89e9-475f-a534-5ae49e9ff63d';
SET @ATH = 'd27d142a-169d-431f-baad-7d7fdb21f127';
SET @OSA = 'a084b4eb-dd71-4a09-a282-72ac81f4d23c';
SET @GET = 'e6d0596f-7910-4d57-9960-9b343b5bb790';
SET @GIR = 'df7f3657-e8d4-47d2-9ef1-266ed48ba735';
SET @RMA = 'c7b46873-3faf-420c-b254-df0c2ef9d543';
SET @RSO = '519f7b96-1f01-4cf7-a031-438f46e8eab1';

-- Matches  (MD1 = past → will finish & score;  MD2 = future → power-up window)
SET @M1 = '0229bb91-673a-11f1-a4e5-4e6a78b21bca'; -- MD1 FCB v ATL
SET @M2 = '0232a045-673a-11f1-a4e5-4e6a78b21bca'; -- MD1 ATH v OSA
SET @M3 = '0232a4c4-673a-11f1-a4e5-4e6a78b21bca'; -- MD1 GET v GIR
SET @MA = '0232a65a-673a-11f1-a4e5-4e6a78b21bca'; -- MD2 ATL v ATH
SET @MB = '0232a7b4-673a-11f1-a4e5-4e6a78b21bca'; -- MD2 OSA v GET
SET @MC = '0232a913-673a-11f1-a4e5-4e6a78b21bca'; -- MD2 GIR v FCB

-- =====================================================================
-- 0) Competition format → 'league' so season-prop types are offered/placeable
-- =====================================================================
UPDATE tournament SET format='league', updated_at=NOW() WHERE id=@PT;

-- =====================================================================
-- 1) Players for the 6 active teams (fixed UUIDs so predictions can ref them)
--    external_id 900001+ (well above real max) → re-runnable via DELETE first.
-- =====================================================================
DELETE FROM player WHERE external_id BETWEEN 900001 AND 900099;

INSERT INTO player (id, created_at, updated_at, version, external_id, name, position, team_id, tournament_assists, tournament_goals, active) VALUES
-- Atlético de Madrid
('b0a70001-0000-4000-8000-000000000001',NOW(),NOW(),0,900001,'Julián Álvarez','Offence',@ATL,4,11,1),
('b0a70001-0000-4000-8000-000000000002',NOW(),NOW(),0,900002,'Antoine Griezmann','Offence',@ATL,7,8,1),
('b0a70001-0000-4000-8000-000000000003',NOW(),NOW(),0,900003,'Alexander Sørloth','Offence',@ATL,2,9,1),
('b0a70001-0000-4000-8000-000000000004',NOW(),NOW(),0,900004,'Koke','Midfield',@ATL,5,1,1),
('b0a70001-0000-4000-8000-000000000005',NOW(),NOW(),0,900005,'Jan Oblak','Goalkeeper',@ATL,0,0,1),
-- Athletic Club
('b0a70001-0000-4000-8000-000000000011',NOW(),NOW(),0,900011,'Nico Williams','Offence',@ATH,6,7,1),
('b0a70001-0000-4000-8000-000000000012',NOW(),NOW(),0,900012,'Iñaki Williams','Offence',@ATH,3,6,1),
('b0a70001-0000-4000-8000-000000000013',NOW(),NOW(),0,900013,'Oihan Sancet','Midfield',@ATH,4,8,1),
('b0a70001-0000-4000-8000-000000000014',NOW(),NOW(),0,900014,'Unai Simón','Goalkeeper',@ATH,0,0,1),
('b0a70001-0000-4000-8000-000000000015',NOW(),NOW(),0,900015,'Gorka Guruzeta','Offence',@ATH,1,5,1),
-- Osasuna
('b0a70001-0000-4000-8000-000000000021',NOW(),NOW(),0,900021,'Rubén García','Midfield',@OSA,4,3,1),
('b0a70001-0000-4000-8000-000000000022',NOW(),NOW(),0,900022,'Abel Bretones','Defence',@OSA,2,0,1),
('b0a70001-0000-4000-8000-000000000023',NOW(),NOW(),0,900023,'Sergio Herrera','Goalkeeper',@OSA,0,0,1),
('b0a70001-0000-4000-8000-000000000024',NOW(),NOW(),0,900024,'Moi Gómez','Midfield',@OSA,3,2,1),
-- Getafe
('b0a70001-0000-4000-8000-000000000031',NOW(),NOW(),0,900031,'Borja Mayoral','Offence',@GET,2,7,1),
('b0a70001-0000-4000-8000-000000000032',NOW(),NOW(),0,900032,'Christantus Uche','Midfield',@GET,3,4,1),
('b0a70001-0000-4000-8000-000000000033',NOW(),NOW(),0,900033,'Luis Milla','Midfield',@GET,5,1,1),
('b0a70001-0000-4000-8000-000000000034',NOW(),NOW(),0,900034,'David Soria','Goalkeeper',@GET,0,0,1),
('b0a70001-0000-4000-8000-000000000035',NOW(),NOW(),0,900035,'Mauro Arambarri','Midfield',@GET,2,2,1),
-- Girona
('b0a70001-0000-4000-8000-000000000041',NOW(),NOW(),0,900041,'Cristhian Stuani','Offence',@GIR,1,8,1),
('b0a70001-0000-4000-8000-000000000042',NOW(),NOW(),0,900042,'Yangel Herrera','Midfield',@GIR,3,3,1),
('b0a70001-0000-4000-8000-000000000043',NOW(),NOW(),0,900043,'Bryan Gil','Offence',@GIR,4,2,1),
('b0a70001-0000-4000-8000-000000000044',NOW(),NOW(),0,900044,'Paulo Gazzaniga','Goalkeeper',@GIR,0,0,1),
('b0a70001-0000-4000-8000-000000000045',NOW(),NOW(),0,900045,'Arnau Martínez','Defence',@GIR,2,1,1),
-- Barça extras (already has Lamine/Raphinha/Ferran/Lewandowski)
('b0a70001-0000-4000-8000-000000000051',NOW(),NOW(),0,900051,'Pedri','Midfield',@FCB,8,4,1),
('b0a70001-0000-4000-8000-000000000052',NOW(),NOW(),0,900052,'Frenkie de Jong','Midfield',@FCB,5,3,1),
('b0a70001-0000-4000-8000-000000000053',NOW(),NOW(),0,900053,'Marc-André ter Stegen','Goalkeeper',@FCB,0,0,1);

-- Player handles for predictions
SET @P_LEWY  = 'b15ad6b6-3497-4d3d-b1b2-df4c07937fdc'; -- Lewandowski (FCB)
SET @P_LAMINE= '748d3e27-1d5e-49b7-a722-1d6f5f87d3df'; -- Lamine (FCB)
SET @P_RAPHA = '8a600210-913c-4297-b886-21a64fafdf8c'; -- Raphinha (FCB)
SET @P_BUDI  = '61ed103a-23f3-4e87-a6bd-f7d45492a2de'; -- Budimir (OSA)
SET @P_JULIAN= 'b0a70001-0000-4000-8000-000000000001';
SET @P_GRIZI = 'b0a70001-0000-4000-8000-000000000002';
SET @P_OBLAK = 'b0a70001-0000-4000-8000-000000000005';
SET @P_NICO  = 'b0a70001-0000-4000-8000-000000000011';
SET @P_UNAI  = 'b0a70001-0000-4000-8000-000000000014';
SET @P_HERRERA='b0a70001-0000-4000-8000-000000000023';
SET @P_MAYORAL='b0a70001-0000-4000-8000-000000000031';
SET @P_SORIA = 'b0a70001-0000-4000-8000-000000000034';
SET @P_STUANI= 'b0a70001-0000-4000-8000-000000000041';
SET @P_YANGEL= 'b0a70001-0000-4000-8000-000000000042';
SET @P_GAZZA = 'b0a70001-0000-4000-8000-000000000044';
SET @P_PEDRI = 'b0a70001-0000-4000-8000-000000000051';
SET @P_TERST = 'b0a70001-0000-4000-8000-000000000053';

-- =====================================================================
-- 2) Coins — every member gets an account + healthy balance + ledger trail
--    (coin_account.id == user_id).  Re-runnable: delete seed ledger first.
-- =====================================================================
DELETE FROM coin_ledger_entry WHERE ref_type='seed';

INSERT INTO coin_account (id, created_at, updated_at, version, balance) VALUES
 (@ANGEL,NOW(),NOW(),0,5000),(@PABLO,NOW(),NOW(),0,5000),(@LAURA,NOW(),NOW(),0,5000),
 (@DAVID,NOW(),NOW(),0,5000),(@SOFIA,NOW(),NOW(),0,5000)
ON DUPLICATE KEY UPDATE balance=VALUES(balance), updated_at=NOW();

-- base grant (admin_adjust) → balance 5000
INSERT INTO coin_ledger_entry (id,created_at,updated_at,version,delta,balance_after,reason,ref_type,ref_id,user_id) VALUES
 (UUID(),NOW(),NOW(),0,5000,5000,'admin_adjust','seed','seed-grant',@ANGEL),
 (UUID(),NOW(),NOW(),0,5000,5000,'admin_adjust','seed','seed-grant',@PABLO),
 (UUID(),NOW(),NOW(),0,5000,5000,'admin_adjust','seed','seed-grant',@LAURA),
 (UUID(),NOW(),NOW(),0,5000,5000,'admin_adjust','seed','seed-grant',@DAVID),
 (UUID(),NOW(),NOW(),0,5000,5000,'admin_adjust','seed','seed-grant',@SOFIA);

-- MD1 matchday-rank rewards (top-3) + prediction-streak bonuses → bump balances
INSERT INTO coin_ledger_entry (id,created_at,updated_at,version,delta,balance_after,reason,ref_type,ref_id,user_id) VALUES
 (UUID(),NOW(),NOW(),0,30,5030,'matchday_rank','seed',CONCAT('seed:rank:MD1:',@ANGEL),@ANGEL),
 (UUID(),NOW(),NOW(),0,40,5070,'prediction_streak','seed',CONCAT('seed:streak:MD1:',@ANGEL),@ANGEL),
 (UUID(),NOW(),NOW(),0,20,5020,'matchday_rank','seed',CONCAT('seed:rank:MD1:',@PABLO),@PABLO),
 (UUID(),NOW(),NOW(),0,20,5040,'prediction_streak','seed',CONCAT('seed:streak:MD1:',@PABLO),@PABLO),
 (UUID(),NOW(),NOW(),0,10,5010,'matchday_rank','seed',CONCAT('seed:rank:MD1:',@LAURA),@LAURA),
 (UUID(),NOW(),NOW(),0,30,5040,'prediction_streak','seed',CONCAT('seed:streak:MD1:',@LAURA),@LAURA),
 (UUID(),NOW(),NOW(),0,10,5010,'prediction_streak','seed',CONCAT('seed:streak:MD1:',@DAVID),@DAVID),
 (UUID(),NOW(),NOW(),0,50,5050,'prediction_streak','seed',CONCAT('seed:streak:MD1:',@SOFIA),@SOFIA);

UPDATE coin_account SET balance=5070, updated_at=NOW() WHERE id=@ANGEL;
UPDATE coin_account SET balance=5040, updated_at=NOW() WHERE id=@PABLO;
UPDATE coin_account SET balance=5040, updated_at=NOW() WHERE id=@LAURA;
UPDATE coin_account SET balance=5010, updated_at=NOW() WHERE id=@DAVID;
UPDATE coin_account SET balance=5050, updated_at=NOW() WHERE id=@SOFIA;

-- =====================================================================
-- 3) Season-prop predictions (all 5 members) — every season type covered.
--    league_winner / league_relegation / top_scorer already exist → kept.
--    Re-runnable: delete the types we add, then insert.
-- =====================================================================
DELETE FROM prediction WHERE league_id=@LID AND type IN
 ('league_runner_up','league_third','league_europa','league_conference',
  'coach_sacked','golden_glove','top_assister','month_mvp');

INSERT INTO prediction (id,created_at,updated_at,version,is_joker,league_id,locked_at,payload_json,placed_at,points_awarded,scored_at,target_id,type,user_id) VALUES
-- league_runner_up  {teamId}
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamId":"',@RMA,'"}'),NOW(),0,NULL,NULL,'league_runner_up',@ANGEL),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamId":"',@FCB,'"}'),NOW(),0,NULL,NULL,'league_runner_up',@PABLO),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamId":"',@ATL,'"}'),NOW(),0,NULL,NULL,'league_runner_up',@LAURA),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamId":"',@FCB,'"}'),NOW(),0,NULL,NULL,'league_runner_up',@DAVID),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamId":"',@ATH,'"}'),NOW(),0,NULL,NULL,'league_runner_up',@SOFIA),
-- league_third  {teamId}
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamId":"',@ATL,'"}'),NOW(),0,NULL,NULL,'league_third',@ANGEL),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamId":"',@ATH,'"}'),NOW(),0,NULL,NULL,'league_third',@PABLO),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamId":"',@RMA,'"}'),NOW(),0,NULL,NULL,'league_third',@LAURA),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamId":"',@OSA,'"}'),NOW(),0,NULL,NULL,'league_third',@DAVID),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamId":"',@GET,'"}'),NOW(),0,NULL,NULL,'league_third',@SOFIA),
-- league_europa  {teamIds:[..2]}
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamIds":["',@ATH,'","',@RSO,'"]}'),NOW(),0,NULL,NULL,'league_europa',@ANGEL),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamIds":["',@OSA,'","',@GIR,'"]}'),NOW(),0,NULL,NULL,'league_europa',@PABLO),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamIds":["',@GET,'","',@ATL,'"]}'),NOW(),0,NULL,NULL,'league_europa',@LAURA),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamIds":["',@ATH,'","',@GIR,'"]}'),NOW(),0,NULL,NULL,'league_europa',@DAVID),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamIds":["',@RMA,'","',@FCB,'"]}'),NOW(),0,NULL,NULL,'league_europa',@SOFIA),
-- league_conference  {teamIds:[1]}
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamIds":["',@GIR,'"]}'),NOW(),0,NULL,NULL,'league_conference',@ANGEL),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamIds":["',@GET,'"]}'),NOW(),0,NULL,NULL,'league_conference',@PABLO),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamIds":["',@OSA,'"]}'),NOW(),0,NULL,NULL,'league_conference',@LAURA),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamIds":["',@GIR,'"]}'),NOW(),0,NULL,NULL,'league_conference',@DAVID),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamIds":["',@ATL,'"]}'),NOW(),0,NULL,NULL,'league_conference',@SOFIA),
-- coach_sacked  {teamId}
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamId":"',@GET,'"}'),NOW(),0,NULL,NULL,'coach_sacked',@ANGEL),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamId":"',@GIR,'"}'),NOW(),0,NULL,NULL,'coach_sacked',@PABLO),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamId":"',@OSA,'"}'),NOW(),0,NULL,NULL,'coach_sacked',@LAURA),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamId":"',@ATL,'"}'),NOW(),0,NULL,NULL,'coach_sacked',@DAVID),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"teamId":"',@GET,'"}'),NOW(),0,NULL,NULL,'coach_sacked',@SOFIA),
-- golden_glove (Zamora)  {playerId} → a GK
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"playerId":"',@P_OBLAK,'"}'),NOW(),0,NULL,NULL,'golden_glove',@ANGEL),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"playerId":"',@P_TERST,'"}'),NOW(),0,NULL,NULL,'golden_glove',@PABLO),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"playerId":"',@P_UNAI,'"}'),NOW(),0,NULL,NULL,'golden_glove',@LAURA),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"playerId":"',@P_SORIA,'"}'),NOW(),0,NULL,NULL,'golden_glove',@DAVID),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"playerId":"',@P_HERRERA,'"}'),NOW(),0,NULL,NULL,'golden_glove',@SOFIA),
-- top_assister  {playerId}
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"playerId":"',@P_PEDRI,'"}'),NOW(),0,NULL,NULL,'top_assister',@ANGEL),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"playerId":"',@P_NICO,'"}'),NOW(),0,NULL,NULL,'top_assister',@PABLO),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"playerId":"',@P_GRIZI,'"}'),NOW(),0,NULL,NULL,'top_assister',@LAURA),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"playerId":"',@P_YANGEL,'"}'),NOW(),0,NULL,NULL,'top_assister',@DAVID),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"playerId":"',@P_LAMINE,'"}'),NOW(),0,NULL,NULL,'top_assister',@SOFIA),
-- month_mvp  {playerId}, target_id = "2025-08"
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"playerId":"',@P_LEWY,'"}'),NOW(),0,NULL,'2025-08','month_mvp',@ANGEL),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"playerId":"',@P_JULIAN,'"}'),NOW(),0,NULL,'2025-08','month_mvp',@PABLO),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"playerId":"',@P_BUDI,'"}'),NOW(),0,NULL,'2025-08','month_mvp',@LAURA),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"playerId":"',@P_STUANI,'"}'),NOW(),0,NULL,'2025-08','month_mvp',@DAVID),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"playerId":"',@P_RAPHA,'"}'),NOW(),0,NULL,'2025-08','month_mvp',@SOFIA);

-- =====================================================================
-- 4) MD2 rival match-props (spy / sabotage targets for Angel) on future games.
--    Angel already owns match props on MB → keep for his repick/double tests.
--    Re-runnable: delete rival (non-Angel) MD2 props first.
-- =====================================================================
DELETE FROM prediction WHERE league_id=@LID
  AND type IN ('match_mvp','match_scorer','match_cards')
  AND user_id <> @ANGEL
  AND target_id IN (@MA,@MB,@MC);

INSERT INTO prediction (id,created_at,updated_at,version,is_joker,league_id,locked_at,payload_json,placed_at,points_awarded,scored_at,target_id,type,user_id) VALUES
 -- Pablo on MA (ATL v ATH)
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"matchId":"',@MA,'","playerId":"',@P_GRIZI,'"}'),NOW(),0,NULL,@MA,'match_mvp',@PABLO),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"matchId":"',@MA,'","playerId":"',@P_JULIAN,'"}'),NOW(),0,NULL,@MA,'match_scorer',@PABLO),
 -- Laura on MC (GIR v FCB)
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"matchId":"',@MC,'","playerId":"',@P_LAMINE,'"}'),NOW(),0,NULL,@MC,'match_mvp',@LAURA),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"matchId":"',@MC,'","range":"high"}'),NOW(),0,NULL,@MC,'match_cards',@LAURA),
 -- David on MB (OSA v GET)
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"matchId":"',@MB,'","playerId":"',@P_MAYORAL,'"}'),NOW(),0,NULL,@MB,'match_mvp',@DAVID),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"matchId":"',@MB,'","playerId":"',@P_BUDI,'"}'),NOW(),0,NULL,@MB,'match_scorer',@DAVID),
 -- Sofia on MA + MC
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"matchId":"',@MA,'","range":"low"}'),NOW(),0,NULL,@MA,'match_cards',@SOFIA),
 (UUID(),NOW(),NOW(),0,b'0',@LID,NULL,CONCAT('{"matchId":"',@MC,'","playerId":"',@P_LEWY,'"}'),NOW(),0,NULL,@MC,'match_scorer',@SOFIA);

-- =====================================================================
-- 5) Finish + score MD1 (closed jornada → leaderboard, reveal, coins shown).
--    Results: M1 FCB 3-1 ATL (home win) | M2 ATH 1-1 OSA (draw) | M3 GET 0-2 GIR
-- =====================================================================
UPDATE match_ SET status='finished', home_goals=3, away_goals=1, winner_team_id=@FCB,
   motm_player_id=@P_LAMINE, total_cards=4, result_duration='REGULAR', updated_at=NOW() WHERE id=@M1;
UPDATE match_ SET status='finished', home_goals=1, away_goals=1, winner_team_id=NULL,
   motm_player_id=@P_BUDI, total_cards=3, result_duration='REGULAR', updated_at=NOW() WHERE id=@M2;
UPDATE match_ SET status='finished', home_goals=0, away_goals=2, winner_team_id=@GIR,
   motm_player_id=@P_STUANI, total_cards=5, result_duration='REGULAR', updated_at=NOW() WHERE id=@M3;

-- Score existing MD1 match_exact predictions: exact=5, correct outcome=2, else 0.
-- M1 3-1
UPDATE prediction SET points_awarded = CASE
    WHEN JSON_EXTRACT(payload_json,'$.homeGoals')=3 AND JSON_EXTRACT(payload_json,'$.awayGoals')=1 THEN 5
    WHEN SIGN(JSON_EXTRACT(payload_json,'$.homeGoals')-JSON_EXTRACT(payload_json,'$.awayGoals'))=SIGN(3-1) THEN 2
    ELSE 0 END,
  scored_at=NOW(), locked_at=(SELECT kickoff_at FROM match_ WHERE id=@M1)
 WHERE league_id=@LID AND type='match_exact' AND target_id=@M1;
-- M2 1-1 (draw)
UPDATE prediction SET points_awarded = CASE
    WHEN JSON_EXTRACT(payload_json,'$.homeGoals')=1 AND JSON_EXTRACT(payload_json,'$.awayGoals')=1 THEN 5
    WHEN SIGN(JSON_EXTRACT(payload_json,'$.homeGoals')-JSON_EXTRACT(payload_json,'$.awayGoals'))=SIGN(1-1) THEN 2
    ELSE 0 END,
  scored_at=NOW(), locked_at=(SELECT kickoff_at FROM match_ WHERE id=@M2)
 WHERE league_id=@LID AND type='match_exact' AND target_id=@M2;
-- M3 0-2
UPDATE prediction SET points_awarded = CASE
    WHEN JSON_EXTRACT(payload_json,'$.homeGoals')=0 AND JSON_EXTRACT(payload_json,'$.awayGoals')=2 THEN 5
    WHEN SIGN(JSON_EXTRACT(payload_json,'$.homeGoals')-JSON_EXTRACT(payload_json,'$.awayGoals'))=SIGN(0-2) THEN 2
    ELSE 0 END,
  scored_at=NOW(), locked_at=(SELECT kickoff_at FROM match_ WHERE id=@M3)
 WHERE league_id=@LID AND type='match_exact' AND target_id=@M3;

SELECT 'SEED OK' AS status,
  (SELECT COUNT(*) FROM prediction WHERE league_id=@LID) AS league_predictions,
  (SELECT COUNT(*) FROM player p JOIN team t ON t.id=p.team_id WHERE t.tournament_id=@PT) AS pd_players,
  (SELECT COUNT(*) FROM coin_account WHERE id IN (@ANGEL,@PABLO,@LAURA,@DAVID,@SOFIA)) AS coin_accounts;
