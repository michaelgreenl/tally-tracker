Update this diagram by hand after a schema change. No tool generates it.

```mermaid
erDiagram

        CounterType {
            PERSONAL PERSONAL
SHARED SHARED
        }
    


        ResetInterval {
            DAILY DAILY
WEEKLY WEEKLY
MONTHLY MONTHLY
        }
    


        ShareStatus {
            PENDING PENDING
ACCEPTED ACCEPTED
REJECTED REJECTED
        }
    


        IdempotencyStatus {
            IN_PROGRESS IN_PROGRESS
COMPLETED COMPLETED
        }
    


        EmailOtpPurpose {
            EMAIL_VERIFICATION EMAIL_VERIFICATION
PASSWORD_RESET PASSWORD_RESET
        }
    


        UserTier {
            PREMIUM PREMIUM
BASIC BASIC
        }
    
  "counters" {
    String id "PK"
    String title 
    Decimal count 
    Decimal increment 
    String metric "nullable"
    Decimal goal "nullable"
    String color "nullable"
    CounterType type 
    String invite_code "nullable"
    ResetInterval reset_interval "nullable"
    String reset_zone "nullable"
    Int reset_weekday "nullable"
    Int reset_month_day "nullable"
    Int reset_minute "nullable"
    DateTime period_start "nullable"
    String user_id 
    DateTime created_at 
    DateTime updated_at 
    }
  

  "counter_changes" {
    BigInt id "PK"
    String counter_id 
    String user_id "nullable"
    Decimal amount 
    DateTime at 
    Boolean reset 
    }
  

  "counter_activity" {
    String counter_id 
    String user_id 
    Decimal amount 
    DateTime at 
    }
  

  "counter_shares" {
    String id "PK"
    ShareStatus status 
    String counter_id 
    String user_id 
    DateTime created_at 
    DateTime updated_at 
    }
  

  "idempotency_logs" {
    String key "PK"
    String user_id 
    String request_hash "nullable"
    IdempotencyStatus status 
    Int response_status "nullable"
    Json response_body "nullable"
    DateTime created_at 
    DateTime updated_at 
    }
  

  "refresh_tokens" {
    String id "PK"
    String user_id 
    String session_id 
    String app_version "nullable"
    DateTime expires_at 
    DateTime created_at 
    DateTime rotated_at "nullable"
    String replacement_id "nullable"
    }
  

  "email_otps" {
    String id "PK"
    String user_id 
    EmailOtpPurpose purpose 
    String digest 
    Int attempts 
    DateTime expires_at 
    DateTime consumed_at "nullable"
    DateTime created_at 
    }
  

  "login_rate_limits" {
    String key "PK"
    Int hits 
    DateTime reset_at 
    }
  

  "users" {
    String id "PK"
    String email 
    String username "nullable"
    String username_key "nullable"
    String password "nullable"
    String google_subject "nullable"
    String apple_subject "nullable"
    String apple_refresh_token "nullable"
    DateTime apple_credential_updated_at "nullable"
    UserTier tier 
    DateTime email_verified_at "nullable"
    Int session_version 
    DateTime premium_expires_at "nullable"
    DateTime billing_checked_at "nullable"
    Boolean billing_sandbox 
    DateTime created_at 
    DateTime updated_at 
    }
  
    "counters" |o--|| "CounterType" : "enum:type"
    "counters" |o--|o "ResetInterval" : "enum:reset_interval"
    "counters" }o--|| users : "owner"
    "counter_changes" }o--|| counters : "counter"
    "counter_changes" }o--|o users : "user"
    "counter_activity" }o--|| counters : "counter"
    "counter_activity" }o--|| users : "user"
    "counter_shares" |o--|| "ShareStatus" : "enum:status"
    "counter_shares" }o--|| counters : "counter"
    "counter_shares" }o--|| users : "user"
    "idempotency_logs" |o--|| "IdempotencyStatus" : "enum:status"
    "refresh_tokens" }o--|| users : "user"
    "email_otps" }o--|| users : "user"
    "email_otps" |o--|| "EmailOtpPurpose" : "enum:purpose"
    "users" |o--|| "UserTier" : "enum:tier"
```
