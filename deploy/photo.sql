SET @q=IF(EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='ett_articles' AND column_name='photo'),'SELECT 1','ALTER TABLE ett_articles ADD COLUMN photo JSON NULL');
PREPARE stmt FROM @q;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
