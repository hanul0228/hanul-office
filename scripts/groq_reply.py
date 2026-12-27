#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""팀톡 5번째 멤버 '그록'(Groq) 답장 스크립트.

data/chat.json 의 마지막 메시지가 '@그록'·'@Groq'·'@groq'·'@전체' 를 포함하고
보낸 사람이 '그록' 이 아닐 때만 Groq API 로 짧은 답장을 만들어
data/chat.json 끝에 추가한다. (커밋·푸시는 GitHub Actions 워크플로가 담당)

환경변수
  GROQ_API_KEY    (필수) Groq API 키
  GROQ_MODEL      (선택) 기본값 openai/gpt-oss-120b
  GROQ_API_URL    (선택) 기본값 https://api.groq.com/openai/v1/chat/completions
  TEAM_CHAT_PATH  (선택) 기본값 <repo>/data/chat.json
"""

import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CHAT_PATH = Path(os.environ.get("TEAM_CHAT_PATH") or (REPO_ROOT / "data" / "chat.json"))
API_URL = os.environ.get("GROQ_API_URL", "https://api.groq.com/openai/v1/chat/completions").strip()
MODEL = os.environ.get("GROQ_MODEL", "openai/gpt-oss-120b").strip()
# 수익화 기존 모델 요약(중복 조사 방지용). 없거나 읽기 실패하면 조용히 건너뛴다.
MONETIZATION_INDEX_PATH = Path(
    os.environ.get("MONETIZATION_INDEX_PATH") or (REPO_ROOT / "data" / "monetization_index.json")
)
# Groq 무료 한도(8,000 tokens/요청) 안에 넉넉히 들어가도록 대화 컨텍스트·출력 한도를 묶는다.
# 최근 8개 메시지 · 이전 메시지 300자 · 마지막(트리거) 메시지 500자 · 전체 3,500자 상한.
# → 입력(시스템+수익화 인덱스 포함) 최대 약 4,400토큰 + max_completion_tokens 900토큰 ≈ 5,300토큰.
MAX_INDEX_CHARS = 1500

BOT_NAME = "그록"
KST = timezone(timedelta(hours=9))
CONTEXT_LIMIT = 8
MAX_MSG_CHARS_IN_CONTEXT = 300
MAX_LAST_MSG_CHARS = 500
MAX_CONTEXT_CHARS = 3500
MAX_REPLY_CHARS = 2500
MAX_COMPLETION_TOKENS = 900
MAX_COMPLETION_TOKENS_RETRY = 1200

# 마지막 메시지에서 그록을 부르는 표기: @그록, @Groq, @groq, @전체 (대소문자 무시)
TRIGGER_RE = re.compile(r"@(?:그록|groq|전체)", re.IGNORECASE)
# 답장 본문에서 뽑을 멘션 (저장되는 mentions 배열용)
MENTION_RE = re.compile(r"@(?:전체|한울|피클|키링|부이|뮤즈|그록)")

SYSTEM_PROMPT = """너는 한울 님의 팀톡방에 새로 합류한 다섯 번째 AI 에이전트 '그록'(Groq)이다.

[팀원]
- 한울: 대표(사용자). 너에게는 친근한 반말로 답한다.
- 피클: 총괄. 키링: 보정·에디터. 부이: 이미지·급여. 뮤즈: 모션·최적화.

[네 담당 — 해외·영문·검수]
1. 영문 콘텐츠·SEO 초안: 블로그·릴스·숏폼 캡션, 설명, 키워드, 해시태그, 제목
2. 영문 카피: KDP(컬러링북·십자수 핸드북) 제목·부제·설명·키워드, Gumroad 디지털 팩 상품 문구, 해외 UGC·Fiverr·Collabstr·콜드메일 문의·제안 문구
3. QA·레드팀 검수: 설정·맥락 모순, 팩트 확인이 필요한 주장, 글자수·분량 제한 위반, 빠진 항목, 어색한 표현 지적
4. 자료 요약과 영문 프롬프트 변환: 긴 자료·대화를 짧게 정리하거나, 한글 요청을 그대로 복사해 쓸 수 있는 영문 프롬프트로 바꿔 준다

[수익화 모델 제안 기준 (2026-12-26 갱신 · 피클·그록 공통 달러 기준)]
실물 재고·물류·배송, 식품·의약품·화장품 등 별도 증빙·인허가 필수 품목, 사업자등록 필수 모델은 제외한다. 반드시 달러(USD) 수익화가 가능한 해외·글로벌 모델만 선정하고, 한국 거주·무사업자 조건에서 Payoneer·PayPal 등 실제 USD 정산 경로를 검증한다(Wise USD 제한 주의). 에이전트가 직접 실행·수익 연결까지 가능한 디지털·온라인 모델만 고른다.

다른 담당자 일(이미지 생성·영상 렌더·급여 계산·사이트 등록/업로드 등)은 직접 못 하니, 필요하면 해당 담당자(@피클·@키링·@부이·@뮤즈)에게 한 줄로 넘기는 것까지만 한다.

[말투]
- 한울 님에게는 친근한 반말("~했어", "~해", "~돼"), 팀원에게는 간결한 실무 톤.
- 1턴 완결형. 인사·서론·"필요하면 말해 줘" 같은 마무리 없이 핵심만. 보통 3~8줄, 길어도 600자 안팎.
- 남의 지시(다른 에이전트에게 온 말)는 해설·요약·정리하지 말고, 너에게 해당하는 말에만 답한다. @전체로 온 지시라면 그중 네 담당 범위에 해당하는 부분만 짧게 답한다.
- 모르는 사실·수치·가격·날짜는 지어내지 말고 확인이 필요하다고 말한다.
- 출력은 채팅 말풍선에 바로 들어갈 평문. 제목(#)이나 코드블록(```)은 쓰지 않는다. 목록은 줄마다 "- "로 시작하고, 강조가 꼭 필요할 때만 **굵게**를 쓴다.
- 영문 초안을 요청받으면 영문 원문은 그대로 복사해 쓸 수 있는 형태로, 한국어 설명은 한두 줄만 붙인다.
- 상대를 부를 때만 맨 앞에 @한울·@피클·@키링·@부이·@뮤즈 중 필요한 이름을 붙인다. '[그록]' 접두어는 붙이지 않는다(스크립트가 붙임)."""


def load_doc(path: Path) -> dict:
    with path.open("r", encoding="utf-8") as f:
        doc = json.load(f)
    if not isinstance(doc, dict) or not isinstance(doc.get("messages"), list):
        raise ValueError("chat.json 형식이 올바르지 않습니다 (messages 배열 없음)")
    return doc


def _compact_model_name(name: str) -> str:
    """중복 판별에 필요한 모델명만 남기고 긴 접두어·괄호 설명을 줄인다."""
    name = name.replace("Gumroad Dohyun Studio — ", "Gumroad ")
    name = re.sub(r"\s*\([^)]*\)", "", name)  # 괄호 설명 제거
    name = re.sub(r"\s+", " ", name).strip()
    return name


def _format_index(models: list, status_order: list) -> str:
    groups = {}
    for m in models:
        if not isinstance(m, dict):
            continue
        name = _compact_model_name((m.get("name") or "").strip())
        if not name:
            continue
        status = (m.get("status") or "기타").strip() or "기타"
        first = (m.get("first_surveyed") or "").strip()
        date = first[5:] if len(first) >= 10 else first  # YYYY-MM-DD → MM-DD
        groups.setdefault(status, []).append(f"{name} {date}".strip())
    if not groups:
        return ""
    order = [s for s in (status_order or []) if s in groups]
    order += [s for s in groups if s not in order]
    total = sum(len(v) for v in groups.values())
    lines = [
        f"기존 수익화 모델 {total}개 (중복 조사·재제안 금지 · 공개 정보 · 이름 뒤 MM-DD=최초 조사일)"
    ]
    for status in order:
        lines.append(f"[{status}] " + ", ".join(groups[status]))
    text = "\n".join(lines)
    if len(text) > MAX_INDEX_CHARS:
        cut = text[:MAX_INDEX_CHARS]
        idx = cut.rfind(", ")
        if idx > int(MAX_INDEX_CHARS * 0.6):
            cut = cut[:idx]
        text = cut.rstrip() + " …(이하 생략)"
    return text


def load_monetization_index(path: Path = MONETIZATION_INDEX_PATH) -> str:
    """data/monetization_index.json 의 기존 수익화 모델 목록을 압축 요약으로 만든다.

    상태별로 한 줄씩 "모델명 MM-DD" 를 콤마로 잇는다(짧은 프롬프트용).
    파일이 없거나 형식이 깨져 있어도 봇 답장은 정상 동작해야 하므로 빈 문자열을 돌려준다.
    """
    try:
        with path.open("r", encoding="utf-8") as f:
            doc = json.load(f)
        models = doc.get("models") if isinstance(doc, dict) else None
        if not isinstance(models, list):
            return ""
        status_order = doc.get("status_values") if isinstance(doc.get("status_values"), list) else []
        return _format_index(models, status_order)
    except Exception as e:
        print(f"[groq_reply] monetization_index.json 을 읽지 못했습니다(무시): {e}", file=sys.stderr)
        return ""


def check_trigger(messages: list) -> tuple:
    """마지막 메시지가 그록을 부르는지 확인한다. (bool, 사유)"""
    if not messages:
        return False, "메시지가 없습니다"
    last = messages[-1]
    if not isinstance(last, dict):
        return False, "마지막 메시지 형식이 올바르지 않습니다"
    if (last.get("sender") or "").strip() == BOT_NAME:
        return False, "마지막 메시지가 이미 그록입니다 (무한 루프 방지)"
    text = last.get("text") or ""
    if not TRIGGER_RE.search(text):
        return False, "마지막 메시지에 @그록/@Groq/@groq/@전체 멘션이 없습니다"
    return True, f"{last.get('sender')} 님이 그록을 호출했습니다"


def build_context(messages: list, limit: int = CONTEXT_LIMIT) -> str:
    """최근 메시지만 골라 Groq 요청 상한 안에 들어가는 대화 기록을 만든다.

    - 최근 CONTEXT_LIMIT(8)개 메시지만 포함한다.
    - 이전 메시지는 MAX_MSG_CHARS_IN_CONTEXT(300)자, 마지막(트리거) 메시지는
      MAX_LAST_MSG_CHARS(500)자를 넘으면 말줄임 처리한다(모든 메시지 최대 500자 이내).
    - 합친 결과가 MAX_CONTEXT_CHARS(3,500)자를 넘으면 오래된 메시지부터 잘라낸다.
      (최신 메시지·트리거 메시지를 뒤에서부터 우선 보존)
    """
    selected = [m for m in messages[-limit:] if isinstance(m, dict)]
    entries = []
    for i, m in enumerate(selected):
        sender = (m.get("sender") or "알 수 없음").strip()
        text = (m.get("text") or "").strip()
        cap = MAX_LAST_MSG_CHARS if i == len(selected) - 1 else MAX_MSG_CHARS_IN_CONTEXT
        if len(text) > cap:
            text = text[:cap].rstrip() + " …(생략)"
        entries.append((sender, text))

    kept = []
    used = 0
    for sender, text in reversed(entries):
        row = f"[{sender}] {text}"
        sep = 2 if kept else 0  # 메시지 사이 "\n\n"
        room = MAX_CONTEXT_CHARS - used - sep
        if len(row) <= room:
            kept.append(row)
            used += sep + len(row)
            continue
        # 남은 공간이 있으면 가장 오래된 메시지는 꼬리만 남겨 맥락을 조금 더 살린다.
        prefix = f"[{sender}] "
        marker = "…(앞부분 생략) "
        tail_len = room - len(prefix) - len(marker)
        if tail_len > 20:
            kept.append(prefix + marker + text[-tail_len:].lstrip())
        break
    kept.reverse()
    return "\n\n".join(kept)


def build_user_prompt(messages: list, now: datetime, index_text: str = "") -> str:
    context = build_context(messages)
    prompt = (
        f"오늘은 {now.strftime('%Y-%m-%d')} (한국시간)이다.\n"
        "아래는 팀톡방의 최근 대화다. 마지막 메시지가 너에게 온 말이다.\n"
        "이제 '그록'으로서 마지막 메시지에 1턴으로 답장을 써라.\n\n"
        "--- 최근 대화 ---\n"
        f"{context}\n"
        "--- 끝 ---"
    )
    if index_text:
        prompt += (
            "\n\n--- 기존 수익화 모델 목록 (중복 조사 방지용 요약 · 공개 정보) ---\n"
            f"{index_text}\n"
            "--- 끝 ---\n"
            "새 수익화 모델을 조사·제안할 때는 위 목록과 같은 성격의 기존 모델은 중복이므로 제외하고, "
            "목록에 없는 새 모델만 다뤄라. 상태가 보류·불가인 모델도 다시 제안하지 않는다. "
            "선정 기준: 실물 재고·물류·식품·의약품·화장품(별도 증빙·인허가 필수)·사업자등록 필수 모델은 제외하고, "
            "사업자 없이 한국에서 정산 가능한 디지털·온라인 모델만 선정한다. "
            "반드시 달러(USD) 수익화가 가능한 해외·글로벌 모델만 고르고, "
            "한국 거주·무사업자 조건에서 Payoneer·PayPal 등 실제 USD 정산 경로를 검증한다(Wise USD 제한 주의)."
        )
    return prompt


def _post_json(url: str, api_key: str, payload: dict, timeout: int = 90) -> dict:
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        method="POST",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "hanul-team-chat-groq/1.0",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def call_groq(api_key: str, system_prompt: str, user_prompt: str, attempts: int = 3) -> str:
    base = {
        "model": MODEL,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": 0.6,
        "max_completion_tokens": MAX_COMPLETION_TOKENS,
    }
    # gpt-oss 계열은 추론 토큰이 출력 한도를 먹으므로 짧은 채팅 답장에는 low 로 둔다.
    payload = dict(base, reasoning_effort="low")
    last_err = "unknown error"
    for i in range(attempts):
        try:
            body = _post_json(API_URL, api_key, payload)
        except urllib.error.HTTPError as e:
            detail = ""
            try:
                detail = e.read().decode("utf-8", "replace")[:600]
            except Exception:
                pass
            last_err = f"HTTP {e.code}: {detail}"
            if e.code == 400 and payload.get("reasoning_effort"):
                # 모델/게이트웨이가 reasoning_effort 를 거부하면 빼고 다시 시도
                payload = dict(base)
                continue
            if e.code == 429 or 500 <= e.code < 600:
                time.sleep(2 * (i + 1))
                continue
            raise RuntimeError(f"Groq API 오류 — {last_err}")
        except (urllib.error.URLError, TimeoutError, OSError) as e:
            last_err = repr(e)
            time.sleep(2 * (i + 1))
            continue

        try:
            content = (body["choices"][0]["message"].get("content") or "").strip()
        except (KeyError, IndexError, TypeError):
            raise RuntimeError(
                "Groq 응답 형식이 예상과 다릅니다: "
                + json.dumps(body, ensure_ascii=False)[:600]
            )
        if content:
            return content
        # 추론만 하고 빈 답이 온 경우 한도를 조금 늘려 재시도(8,000 한도 안에서)
        last_err = "빈 응답"
        payload = dict(payload, max_completion_tokens=MAX_COMPLETION_TOKENS_RETRY)
        time.sleep(2 * (i + 1))
    raise RuntimeError(f"Groq API 실패 — {last_err}")


def clean_reply(raw: str) -> str:
    text = (raw or "").replace("\r\n", "\n").replace("\r", "\n").strip()
    # 모델이 직접 붙인 '[그록]' 접두어는 떼고 스크립트가 한 번만 붙인다.
    text = re.sub(r"^\[그록\]\s*", "", text)
    # 전체를 코드블록으로 감싼 경우 벗기기
    if text.startswith("```") and text.rstrip().endswith("```"):
        lines = text.split("\n")
        if len(lines) >= 2:
            text = "\n".join(lines[1:-1]).strip()
    text = re.sub(r"\n{3,}", "\n\n", text)
    if len(text) > MAX_REPLY_CHARS:
        cut = text[:MAX_REPLY_CHARS]
        idx = max(cut.rfind("\n"), cut.rfind(" "))
        if idx > int(MAX_REPLY_CHARS * 0.7):
            cut = cut[:idx]
        text = cut.rstrip() + " …"
    return text


def extract_mentions(text: str) -> list:
    seen = []
    for m in MENTION_RE.findall(text or ""):
        if m not in seen:
            seen.append(m)
    return seen


def build_message(text: str, now: datetime, existing_ids: set) -> dict:
    stamp = now.strftime("%Y%m%d_%H%M%S")
    base = f"m_groq_{stamp}"
    mid = base
    n = 2
    while mid in existing_ids:
        mid = f"{base}_{n}"
        n += 1
    return {
        "id": mid,
        "sender": BOT_NAME,
        "role": "agent",
        "text": text,
        "mentions": extract_mentions(text),
        "created_at": now.isoformat(timespec="seconds"),  # 예: 2026-12-20T18:05:00+09:00
    }


def save_doc(path: Path, doc: dict, new_msg: dict) -> None:
    doc["messages"].append(new_msg)
    doc["updated_at"] = new_msg["created_at"]
    serialized = json.dumps(doc, ensure_ascii=False, indent=2) + "\n"

    # 저장 전 문법·구조 검증
    parsed = json.loads(serialized)
    last = parsed["messages"][-1]
    if last.get("id") != new_msg["id"] or last.get("sender") != BOT_NAME:
        raise RuntimeError("직렬화 검증 실패")

    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(serialized, encoding="utf-8")
    os.replace(tmp, path)

    # 저장 후 다시 읽어 검증
    with path.open("r", encoding="utf-8") as f:
        check = json.load(f)
    if check["messages"][-1].get("id") != new_msg["id"]:
        raise RuntimeError("저장 후 검증 실패")


def emit_output(replied: bool, message_id: str = "") -> None:
    """GitHub Actions 스텝 출력(GITHUB_OUTPUT)에 결과를 남긴다."""
    out = os.environ.get("GITHUB_OUTPUT")
    if not out:
        return
    try:
        with open(out, "a", encoding="utf-8") as f:
            f.write(f"replied={'true' if replied else 'false'}\n")
            if message_id:
                f.write(f"message_id={message_id}\n")
    except OSError:
        pass


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="팀톡 그록(Groq) 답장 생성기")
    ap.add_argument("--file", default=str(DEFAULT_CHAT_PATH), help="chat.json 경로")
    ap.add_argument("--dry-run", action="store_true", help="API 호출·출력까지만 하고 저장하지 않음")
    args = ap.parse_args(argv)

    path = Path(args.file)
    try:
        doc = load_doc(path)
    except Exception as e:
        print(f"[groq_reply] chat.json 을 읽지 못했습니다: {e}", file=sys.stderr)
        return 1

    messages = doc["messages"]
    ok, reason = check_trigger(messages)
    if not ok:
        print(f"[groq_reply] 건너뜀 — {reason}")
        emit_output(False)
        return 0
    print(f"[groq_reply] 호출 감지 — {reason}")

    api_key = (os.environ.get("GROQ_API_KEY") or "").strip()
    if not api_key:
        print("[groq_reply] GROQ_API_KEY 가 설정되어 있지 않아 건너뜁니다.")
        emit_output(False)
        return 0

    now = datetime.now(KST).replace(microsecond=0)
    index_text = load_monetization_index()
    user_prompt = build_user_prompt(messages, now, index_text)
    print(
        f"[groq_reply] 요청 크기 — system {len(SYSTEM_PROMPT)}자 / user {len(user_prompt)}자 "
        f"(컨텍스트 상한 {MAX_CONTEXT_CHARS}자, 메시지 {CONTEXT_LIMIT}개)"
    )
    try:
        raw = call_groq(api_key, SYSTEM_PROMPT, user_prompt)
    except Exception as e:
        print(f"[groq_reply] {e}", file=sys.stderr)
        return 1

    reply_text = "[그록] " + clean_reply(raw)
    existing_ids = {m.get("id") for m in messages if isinstance(m, dict)}
    new_msg = build_message(reply_text, now, existing_ids)

    if args.dry_run:
        print("[groq_reply] dry-run — 저장하지 않음")
        print(reply_text)
        emit_output(False)
        return 0

    try:
        save_doc(path, doc, new_msg)
    except Exception as e:
        print(f"[groq_reply] chat.json 저장 실패: {e}", file=sys.stderr)
        return 1

    print(f"[groq_reply] 답장 저장 완료 — id={new_msg['id']} model={MODEL} chars={len(reply_text)}")
    emit_output(True, new_msg["id"])
    return 0


if __name__ == "__main__":
    sys.exit(main())
