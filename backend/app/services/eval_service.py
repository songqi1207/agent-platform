from datetime import datetime

from sqlalchemy.orm import Session

from app.repositories.eval_repo import EvalRepository
from app.schemas.chat import ChatCompletionRequest
from app.schemas.eval import EvalDatasetCreate, EvalResultItem, EvalResultsResponse, EvalRunRequest, EvalRunResponse
from app.services.agent_service import AgentService
from app.services.chat_service import ChatService
from app.services.errors import BadRequestError, ConflictError, NotFoundError
from app.services.rag_utils import tokenize


class EvalService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = EvalRepository(db)
        self.agent_service = AgentService(db)
        self.chat_service = ChatService(db)

    def create_dataset(self, payload: EvalDatasetCreate):
        existing = self.repo.get_dataset_by_name(payload.name)
        if existing:
            raise ConflictError(f"Dataset already exists: {payload.name}")
        dataset = self.repo.create_dataset(
            {
                "name": payload.name,
                "description": payload.description,
            }
        )
        for case in payload.cases:
            self.repo.create_case(
                {
                    "dataset_id": dataset.id,
                    "question": case.question,
                    "expected_answer": case.expected_answer,
                    "reference_keywords": ",".join(case.reference_keywords),
                }
            )
        return dataset

    def list_datasets(self):
        return self.repo.list_datasets()

    def run(self, payload: EvalRunRequest) -> EvalRunResponse:
        dataset = self.repo.get_dataset(payload.dataset_id)
        if not dataset:
            raise NotFoundError(f"Dataset not found: {payload.dataset_id}")
        cases = self.repo.list_cases(payload.dataset_id)
        if not cases:
            raise BadRequestError("Dataset has no cases.")

        self.agent_service.get_agent(payload.agent_id)
        self.agent_service.get_latest_published_version(payload.agent_id)

        run = self.repo.create_run(
            {
                "dataset_id": payload.dataset_id,
                "agent_id": payload.agent_id,
                "status": "running",
                "average_score": 0.0,
            }
        )

        try:
            scores: list[float] = []
            for case in cases:
                session_id = f"eval_{run.id}_{case.id}"
                chat_resp = self.chat_service.complete(
                    ChatCompletionRequest(
                        agent_id=payload.agent_id,
                        session_id=session_id,
                        user_id="eval",
                        message=case.question,
                    )
                )
                score, reason = self._score_answer(
                    answer=chat_resp.answer,
                    expected_answer=case.expected_answer,
                    reference_keywords=case.reference_keywords,
                )
                scores.append(score)
                self.repo.create_result(
                    {
                        "run_id": run.id,
                        "dataset_id": payload.dataset_id,
                        "case_id": case.id,
                        "agent_id": payload.agent_id,
                        "question": case.question,
                        "answer": chat_resp.answer,
                        "score": score,
                        "reason": reason,
                    }
                )

            avg = round(sum(scores) / len(scores), 2)
            self.repo.update_run(
                run,
                average_score=avg,
                status="completed",
                finished_at=datetime.utcnow(),
            )
            return EvalRunResponse(
                task_id=run.id,
                dataset_id=run.dataset_id,
                agent_id=run.agent_id,
                status="completed",
                average_score=avg,
            )
        except Exception:
            self.repo.update_run(
                run,
                average_score=0.0,
                status="failed",
                finished_at=datetime.utcnow(),
            )
            raise

    def get_results(self, task_id: str) -> EvalResultsResponse:
        run = self.repo.get_run(task_id)
        if not run:
            raise NotFoundError(f"Eval task not found: {task_id}")
        results = self.repo.list_results(task_id)
        items = [
            EvalResultItem(
                case_id=result.case_id,
                question=result.question,
                answer=result.answer,
                score=result.score,
                reason=result.reason,
            )
            for result in results
        ]
        return EvalResultsResponse(
            task_id=run.id,
            dataset_id=run.dataset_id,
            agent_id=run.agent_id,
            status=run.status,
            average_score=run.average_score,
            created_at=run.created_at,
            finished_at=run.finished_at,
            items=items,
        )

    def _score_answer(self, *, answer: str, expected_answer: str, reference_keywords: str) -> tuple[float, str]:
        answer_tokens = set(tokenize(answer))
        expected_tokens = set(tokenize(expected_answer))
        keyword_list = [kw.strip().lower() for kw in reference_keywords.split(",") if kw.strip()]

        if keyword_list:
            hit = sum(1 for kw in keyword_list if kw in answer.lower())
            keyword_score = 100.0 * hit / len(keyword_list)
        else:
            keyword_score = 100.0

        if expected_tokens:
            inter = len(answer_tokens & expected_tokens)
            union = len(answer_tokens | expected_tokens)
            sim_score = 100.0 * inter / union if union > 0 else 0.0
        else:
            sim_score = 100.0

        final_score = round(keyword_score * 0.6 + sim_score * 0.4, 2)
        reason = (
            f"keyword_score={keyword_score:.2f}, "
            f"similarity_score={sim_score:.2f}, "
            f"final={final_score:.2f}"
        )
        return final_score, reason
