-- Account deletion sets "user_id" to NULL on the changes of the account.
CREATE INDEX "counter_changes_user_id_idx" ON "counter_changes"("user_id");
