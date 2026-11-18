CREATE TABLE "counter_changes" (
    "id" BIGSERIAL NOT NULL,
    "counter_id" TEXT NOT NULL,
    "user_id" UUID,
    "amount" DECIMAL(15,6) NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "counter_changes_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "counter_changes_counter_id_fkey" FOREIGN KEY ("counter_id") REFERENCES "counters"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "counter_changes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "counter_changes_counter_id_at_idx" ON "counter_changes"("counter_id", "at");
