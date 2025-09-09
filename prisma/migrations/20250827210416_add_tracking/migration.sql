-- CreateTable
CREATE TABLE "public"."Tracking" (
    "id" SERIAL NOT NULL,
    "endpointAccess" TEXT NOT NULL,
    "requestMethod" TEXT NOT NULL,
    "statusCode" INTEGER NOT NULL,
    "responseTime" INTEGER NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT,

    CONSTRAINT "Tracking_pkey" PRIMARY KEY ("id")
);
