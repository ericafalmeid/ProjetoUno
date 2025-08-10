-- CreateTable
CREATE TABLE "public"."match" (
    "id" VARCHAR(255) NOT NULL,
    "code" VARCHAR(6) NOT NULL,
    "password" VARCHAR(255),
    "status" VARCHAR(10) NOT NULL,
    "max_players" INTEGER NOT NULL,
    "started_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "match_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "match_code_key" ON "public"."match"("code");
