from __future__ import annotations

from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, description="User query from chatbot input")
    user_id: str = Field(default="demo-user")
    locale: str = Field(default="ko-KR")


class DeepLink(BaseModel):
    label: str
    url: str


class ChatResponse(BaseModel):
    markdown: str
    deep_links: list[DeepLink]
    steps: list[dict]
