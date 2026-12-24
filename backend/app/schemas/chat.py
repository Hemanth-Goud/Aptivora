from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints


class ChatMessage(BaseModel):
    sender: Literal["user", "assistant"]
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20_000)]


class ChatIn(BaseModel):
    """The conversation so far. The last message is the new question."""

    messages: list[ChatMessage] = Field(min_length=1, max_length=20)


class ChatOut(BaseModel):
    reply: str
    model: str
