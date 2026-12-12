-- The counter list of an account, the join limit, and account deletion find these rows by user.
CREATE INDEX "counters_user_id_idx" ON "counters"("user_id");
CREATE INDEX "counter_shares_user_id_idx" ON "counter_shares"("user_id");
