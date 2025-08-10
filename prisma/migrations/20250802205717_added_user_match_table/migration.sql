-- CreateTable
CREATE TABLE "public"."user_match" (
    "id" SERIAL NOT NULL,
    "user_id" VARCHAR(255) NOT NULL,
    "match_id" VARCHAR(255) NOT NULL,
    "owner" BOOLEAN NOT NULL,

    CONSTRAINT "user_match_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "user_match_user_id_match_id_key" ON "public"."user_match"("user_id", "match_id");

-- AddForeignKey
ALTER TABLE "public"."user_match" ADD CONSTRAINT "user_match_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."user_match" ADD CONSTRAINT "user_match_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "public"."match"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
