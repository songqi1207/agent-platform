from abc import ABC, abstractmethod


class ToolBase(ABC):
    name: str
    description: str
    schema: dict

    @abstractmethod
    def run(self, args: dict) -> dict:
        raise NotImplementedError

