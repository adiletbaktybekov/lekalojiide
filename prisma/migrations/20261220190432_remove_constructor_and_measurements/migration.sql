-- AlterEnum
BEGIN;
CREATE TYPE "Role_new" AS ENUM ('CUSTOMER', 'CONTENT_MANAGER', 'ADMIN');
ALTER TABLE "users" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "users" ALTER COLUMN "role" TYPE "Role_new" USING ("role"::text::"Role_new");
ALTER TYPE "Role" RENAME TO "Role_old";
ALTER TYPE "Role_new" RENAME TO "Role";
DROP TYPE "Role_old";
ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'CUSTOMER';
COMMIT;

-- DropForeignKey
ALTER TABLE "constructor_audit_logs" DROP CONSTRAINT "constructor_audit_logs_project_id_fkey";

-- DropForeignKey
ALTER TABLE "garment_projects" DROP CONSTRAINT "garment_projects_author_id_fkey";

-- DropForeignKey
ALTER TABLE "garment_projects" DROP CONSTRAINT "garment_projects_measurement_profile_id_fkey";

-- DropForeignKey
ALTER TABLE "garment_projects" DROP CONSTRAINT "garment_projects_product_id_fkey";

-- DropForeignKey
ALTER TABLE "graded_piece_revisions" DROP CONSTRAINT "graded_piece_revisions_piece_id_fkey";

-- DropForeignKey
ALTER TABLE "graded_piece_revisions" DROP CONSTRAINT "graded_piece_revisions_project_id_fkey";

-- DropForeignKey
ALTER TABLE "grading_rules" DROP CONSTRAINT "grading_rules_piece_id_fkey";

-- DropForeignKey
ALTER TABLE "grading_rules" DROP CONSTRAINT "grading_rules_project_id_fkey";

-- DropForeignKey
ALTER TABLE "measurement_profile_history" DROP CONSTRAINT "measurement_profile_history_profile_id_fkey";

-- DropForeignKey
ALTER TABLE "measurement_profiles" DROP CONSTRAINT "measurement_profiles_user_id_fkey";

-- DropForeignKey
ALTER TABLE "pattern_pieces" DROP CONSTRAINT "pattern_pieces_project_id_fkey";

-- DropForeignKey
ALTER TABLE "physical_calibration_records" DROP CONSTRAINT "physical_calibration_records_project_id_fkey";

-- DropForeignKey
ALTER TABLE "raw_pattern_assets" DROP CONSTRAINT "raw_pattern_assets_project_id_fkey";

-- DropForeignKey
ALTER TABLE "seam_connections" DROP CONSTRAINT "seam_connections_project_id_fkey";

-- DropForeignKey
ALTER TABLE "simulation_runs" DROP CONSTRAINT "simulation_runs_project_id_fkey";

-- DropTable
DROP TABLE "avatar_profiles";

-- DropTable
DROP TABLE "constructor_audit_logs";

-- DropTable
DROP TABLE "fabric_materials";

-- DropTable
DROP TABLE "garment_projects";

-- DropTable
DROP TABLE "graded_piece_revisions";

-- DropTable
DROP TABLE "grading_rules";

-- DropTable
DROP TABLE "measurement_profile_history";

-- DropTable
DROP TABLE "measurement_profiles";

-- DropTable
DROP TABLE "pattern_pieces";

-- DropTable
DROP TABLE "pattern_templates";

-- DropTable
DROP TABLE "physical_calibration_records";

-- DropTable
DROP TABLE "raw_pattern_assets";

-- DropTable
DROP TABLE "seam_connections";

-- DropTable
DROP TABLE "simulation_runs";

-- DropEnum
DROP TYPE "BodyType";

-- DropEnum
DROP TYPE "MeasurementUnit";

-- DropEnum
DROP TYPE "ProjectStatus";
