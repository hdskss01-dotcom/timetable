# Supabase 테이블 생성 및 액세스 정책 가이드라인

앞으로 데이터베이스 테이블을 설계, 생성 및 액세스할 때는 다음 보안 및 권한 정책을 반드시 준수하여 작업해야 합니다.

## 1. 명시적 권한 부여 (GRANT)
`anon`과 `authenticated` 역할(Role)이 PostgREST API를 통해 테이블에 접근할 수 있도록 테이블 생성 시 명시적인 `GRANT` SQL 문을 반드시 포함해야 합니다.

```sql
-- 예시: 테이블에 대한 권한 부여
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE 테이블명 TO anon, authenticated;
-- 필요 시 시퀀스에 대한 권한도 부여
GRANT USAGE, SELECT ON SEQUENCE 테이블명_id_seq TO anon, authenticated;
```

## 2. 행 레벨 보안 (RLS, Row Level Security) 활성화 및 정책(Policy) 적용
데이터의 보안을 보장하기 위해 RLS를 항상 활성화하며, 인증된 사용자(`authenticated`)가 본인의 데이터(예: 일기 등)만 읽고 쓸 수 있도록 Policy를 함께 작성해야 합니다.

```sql
-- RLS 활성화
ALTER TABLE 테이블명 ENABLE ROW LEVEL SECURITY;

-- 인증된 유저(authenticated)가 본인의 데이터만 조회할 수 있는 정책
CREATE POLICY "Users can view their own entries" 
ON 테이블명 
FOR SELECT 
TO authenticated 
USING (auth.uid() = user_id);

-- 인증된 유저(authenticated)가 본인의 데이터만 추가할 수 있는 정책
CREATE POLICY "Users can insert their own entries" 
ON 테이블명 
FOR INSERT 
TO authenticated 
WITH CHECK (auth.uid() = user_id);

-- 인증된 유저(authenticated)가 본인의 데이터만 수정할 수 있는 정책
CREATE POLICY "Users can update their own entries" 
ON 테이블명 
FOR UPDATE 
TO authenticated 
USING (auth.uid() = user_id) 
WITH CHECK (auth.uid() = user_id);

-- 인증된 유저(authenticated)가 본인의 데이터만 삭제할 수 있는 정책
CREATE POLICY "Users can delete their own entries" 
ON 테이블명 
FOR DELETE 
TO authenticated 
USING (auth.uid() = user_id);
```
