-- CreateEnum
CREATE TYPE "TeacherRole" AS ENUM ('teacher', 'editor');

-- CreateEnum
CREATE TYPE "AccountStatus" AS ENUM ('active', 'disabled');

-- CreateEnum
CREATE TYPE "ChallengeStatus" AS ENUM ('draft', 'published', 'archived');

-- CreateEnum
CREATE TYPE "PackageKind" AS ENUM ('module', 'challenge');

-- CreateEnum
CREATE TYPE "PackageStatus" AS ENUM ('published', 'withdrawn');

-- CreateTable
CREATE TABLE "teacher_account" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "institution_name" TEXT NOT NULL,
    "grade" INTEGER NOT NULL DEFAULT 6,
    "password_hash" TEXT NOT NULL,
    "teacher_code" TEXT NOT NULL,
    "role" "TeacherRole" NOT NULL DEFAULT 'teacher',
    "status" "AccountStatus" NOT NULL DEFAULT 'active',
    "failed_logins" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "teacher_account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teacher_session" (
    "token_hash" TEXT NOT NULL,
    "teacher_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "last_seen_at" TIMESTAMPTZ(3) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "teacher_session_pkey" PRIMARY KEY ("token_hash")
);

-- CreateTable
CREATE TABLE "challenge" (
    "id" UUID NOT NULL,
    "teacher_id" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "chapter" TEXT NOT NULL,
    "mechanic" TEXT NOT NULL,
    "guide_intro" JSONB NOT NULL,
    "competencies" JSONB NOT NULL,
    "status" "ChallengeStatus" NOT NULL DEFAULT 'draft',
    "current_version" TEXT,
    "published_content" JSONB,
    "published_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "challenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "challenge_item" (
    "id" UUID NOT NULL,
    "challenge_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "content" JSONB NOT NULL,

    CONSTRAINT "challenge_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "package" (
    "id" UUID NOT NULL,
    "package_id" TEXT NOT NULL,
    "kind" "PackageKind" NOT NULL,
    "title" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "grade" INTEGER NOT NULL,
    "number" INTEGER,
    "chapter" TEXT NOT NULL,
    "stop" TEXT,
    "version" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "teacher_code" TEXT,
    "format_version" TEXT NOT NULL,
    "min_app_version" TEXT NOT NULL,
    "status" "PackageStatus" NOT NULL DEFAULT 'published',
    "published_at" TIMESTAMPTZ(3) NOT NULL,
    "challenge_id" UUID,
    "published_by" UUID,

    CONSTRAINT "package_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "teacher_account_email_key" ON "teacher_account"("email");

-- CreateIndex
CREATE UNIQUE INDEX "teacher_account_teacher_code_key" ON "teacher_account"("teacher_code");

-- CreateIndex
CREATE INDEX "teacher_session_teacher_id_idx" ON "teacher_session"("teacher_id");

-- CreateIndex
CREATE INDEX "challenge_teacher_id_status_idx" ON "challenge"("teacher_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "challenge_teacher_id_number_key" ON "challenge"("teacher_id", "number");

-- CreateIndex
CREATE UNIQUE INDEX "challenge_item_challenge_id_position_key" ON "challenge_item"("challenge_id", "position");

-- CreateIndex
CREATE INDEX "package_grade_status_idx" ON "package"("grade", "status");

-- CreateIndex
CREATE INDEX "package_teacher_code_status_idx" ON "package"("teacher_code", "status");

-- CreateIndex
CREATE UNIQUE INDEX "package_package_id_version_key" ON "package"("package_id", "version");

-- AddForeignKey
ALTER TABLE "teacher_session" ADD CONSTRAINT "teacher_session_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "teacher_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "challenge" ADD CONSTRAINT "challenge_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "teacher_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "challenge_item" ADD CONSTRAINT "challenge_item_challenge_id_fkey" FOREIGN KEY ("challenge_id") REFERENCES "challenge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package" ADD CONSTRAINT "package_challenge_id_fkey" FOREIGN KEY ("challenge_id") REFERENCES "challenge"("id") ON DELETE SET NULL ON UPDATE CASCADE;
