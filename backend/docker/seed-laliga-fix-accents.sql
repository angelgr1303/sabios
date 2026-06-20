-- Corrective: re-insert seeded PD players with CORRECT UTF-8 names + backfill
-- positions on the 11 pre-existing NULL-position players.
-- RUN WITH: mysql --default-character-set=utf8mb4  (else accents double-encode).
SET NAMES utf8mb4;

SET @ATL='fa03d797-89e9-475f-a534-5ae49e9ff63d';
SET @ATH='d27d142a-169d-431f-baad-7d7fdb21f127';
SET @OSA='a084b4eb-dd71-4a09-a282-72ac81f4d23c';
SET @GET='e6d0596f-7910-4d57-9960-9b343b5bb790';
SET @GIR='df7f3657-e8d4-47d2-9ef1-266ed48ba735';
SET @FCB='d0df5759-5cc6-4084-b0f8-674524f5f1d8';

DELETE FROM player WHERE external_id BETWEEN 900001 AND 900099;

INSERT INTO player (id, created_at, updated_at, version, external_id, name, position, team_id, tournament_assists, tournament_goals, active) VALUES
('b0a70001-0000-4000-8000-000000000001',NOW(),NOW(),0,900001,'Julián Álvarez','Offence',@ATL,4,11,1),
('b0a70001-0000-4000-8000-000000000002',NOW(),NOW(),0,900002,'Antoine Griezmann','Offence',@ATL,7,8,1),
('b0a70001-0000-4000-8000-000000000003',NOW(),NOW(),0,900003,'Alexander Sørloth','Offence',@ATL,2,9,1),
('b0a70001-0000-4000-8000-000000000004',NOW(),NOW(),0,900004,'Koke','Midfield',@ATL,5,1,1),
('b0a70001-0000-4000-8000-000000000005',NOW(),NOW(),0,900005,'Jan Oblak','Goalkeeper',@ATL,0,0,1),
('b0a70001-0000-4000-8000-000000000011',NOW(),NOW(),0,900011,'Nico Williams','Offence',@ATH,6,7,1),
('b0a70001-0000-4000-8000-000000000012',NOW(),NOW(),0,900012,'Iñaki Williams','Offence',@ATH,3,6,1),
('b0a70001-0000-4000-8000-000000000013',NOW(),NOW(),0,900013,'Oihan Sancet','Midfield',@ATH,4,8,1),
('b0a70001-0000-4000-8000-000000000014',NOW(),NOW(),0,900014,'Unai Simón','Goalkeeper',@ATH,0,0,1),
('b0a70001-0000-4000-8000-000000000015',NOW(),NOW(),0,900015,'Gorka Guruzeta','Offence',@ATH,1,5,1),
('b0a70001-0000-4000-8000-000000000021',NOW(),NOW(),0,900021,'Rubén García','Midfield',@OSA,4,3,1),
('b0a70001-0000-4000-8000-000000000022',NOW(),NOW(),0,900022,'Abel Bretones','Defence',@OSA,2,0,1),
('b0a70001-0000-4000-8000-000000000023',NOW(),NOW(),0,900023,'Sergio Herrera','Goalkeeper',@OSA,0,0,1),
('b0a70001-0000-4000-8000-000000000024',NOW(),NOW(),0,900024,'Moi Gómez','Midfield',@OSA,3,2,1),
('b0a70001-0000-4000-8000-000000000031',NOW(),NOW(),0,900031,'Borja Mayoral','Offence',@GET,2,7,1),
('b0a70001-0000-4000-8000-000000000032',NOW(),NOW(),0,900032,'Christantus Uche','Midfield',@GET,3,4,1),
('b0a70001-0000-4000-8000-000000000033',NOW(),NOW(),0,900033,'Luis Milla','Midfield',@GET,5,1,1),
('b0a70001-0000-4000-8000-000000000034',NOW(),NOW(),0,900034,'David Soria','Goalkeeper',@GET,0,0,1),
('b0a70001-0000-4000-8000-000000000035',NOW(),NOW(),0,900035,'Mauro Arambarri','Midfield',@GET,2,2,1),
('b0a70001-0000-4000-8000-000000000041',NOW(),NOW(),0,900041,'Cristhian Stuani','Offence',@GIR,1,8,1),
('b0a70001-0000-4000-8000-000000000042',NOW(),NOW(),0,900042,'Yangel Herrera','Midfield',@GIR,3,3,1),
('b0a70001-0000-4000-8000-000000000043',NOW(),NOW(),0,900043,'Bryan Gil','Offence',@GIR,4,2,1),
('b0a70001-0000-4000-8000-000000000044',NOW(),NOW(),0,900044,'Paulo Gazzaniga','Goalkeeper',@GIR,0,0,1),
('b0a70001-0000-4000-8000-000000000045',NOW(),NOW(),0,900045,'Arnau Martínez','Defence',@GIR,2,1,1),
('b0a70001-0000-4000-8000-000000000051',NOW(),NOW(),0,900051,'Pedri','Midfield',@FCB,8,4,1),
('b0a70001-0000-4000-8000-000000000052',NOW(),NOW(),0,900052,'Frenkie de Jong','Midfield',@FCB,5,3,1),
('b0a70001-0000-4000-8000-000000000053',NOW(),NOW(),0,900053,'Marc-André ter Stegen','Goalkeeper',@FCB,0,0,1);

-- Backfill positions on pre-existing NULL-position players (so grouping +
-- position-based goalscorer scoring have a position for everyone).
UPDATE player SET position='Offence'   WHERE position IS NULL AND name IN
 ('Mikel Oyarzabal','Vedat Muriqi','Vinicius Junior','Ante Budimir','Lamine Yamal',
  'Raphinha','Ferrán Torres','Kylian Mbappé','Robert Lewandowski','Toni Martínez','Borja Iglesias');
-- Any remaining NULLs → default to Midfield so nothing is unclassified.
UPDATE player SET position='Midfield' WHERE position IS NULL OR position='';

SELECT 'ACCENTS FIXED' s,
 (SELECT name FROM player WHERE external_id=900001) AS sample1,
 (SELECT name FROM player WHERE external_id=900003) AS sample2,
 (SELECT COUNT(*) FROM player WHERE position IS NULL) AS null_positions;
