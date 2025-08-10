-- AlterTable
ALTER TABLE "public"."user_match" ADD COLUMN     "spoke_uno" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "public"."round" (
    "id" SERIAL NOT NULL,
    "user_match_id" INTEGER NOT NULL,
    "round" INTEGER NOT NULL,
    "hand" INTEGER[],
    "score" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "round_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "public"."round" ADD CONSTRAINT "round_user_match_id_fkey" FOREIGN KEY ("user_match_id") REFERENCES "public"."user_match"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
