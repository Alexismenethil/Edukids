class_name GuestAttemptRepository
extends InMemoryAttemptRepository
## Usa las mismas reglas de intentos que el aula, pero las guarda en el archivo local del invitado.

const ATTEMPT_FIELDS := ["id", "student_id", "level_key", "package_version", "kind", "status", "started_at_ms",
	"finished_at_ms", "correct_count", "total_count", "percent", "stars", "cneb_grade", "lives_lost", "hints_used"]
const ANSWER_FIELDS := ["id", "attempt_id", "item_id", "value", "is_correct", "first_try", "with_hint", "time_ms", "answered_at_ms"]
const ATTEMPT_INTS := ["started_at_ms", "finished_at_ms", "correct_count", "total_count", "stars", "lives_lost", "hints_used"]
const ANSWER_INTS := ["time_ms", "answered_at_ms"]
const ANSWER_BOOLS := ["is_correct", "first_try", "with_hint"]

var _store: GuestFileStore


func _init(store: GuestFileStore) -> void:
	_store = store
	var data := store.snapshot()
	for row: Dictionary in data["attempts"]:
		var attempt := Attempt.new()
		for field: String in ATTEMPT_FIELDS:
			if field in ATTEMPT_INTS:
				attempt.set(field, int(row[field]))
			elif field in ["kind", "status"]:
				attempt.set(field, StringName(str(row[field])))
			elif field == "percent":
				attempt.set(field, float(row[field]))
			else:
				attempt.set(field, str(row[field]))
		_attempts.append(attempt)
	for row: Dictionary in data["answers"]:
		var answer := AttemptAnswer.new()
		for field: String in ANSWER_FIELDS:
			if field in ANSWER_INTS:
				answer.set(field, int(row[field]))
			elif field in ANSWER_BOOLS:
				answer.set(field, bool(row[field]))
			else:
				answer.set(field, row[field])
		_answers.append(answer)


func create_attempt(attempt: Attempt) -> Result:
	if attempt.student_id != GuestStudentRepository.GUEST_ID:
		return Result.fail(&"guest_not_found", "El intento no pertenece al invitado.")
	var before := _attempts.duplicate()
	var result := super.create_attempt(attempt)
	if not result.is_ok():
		return result
	result = _persist()
	if not result.is_ok():
		_attempts.assign(before)
	return result


func save_answer(answer: AttemptAnswer) -> Result:
	if not _attempts.any(func(attempt: Attempt) -> bool: return attempt.id == answer.attempt_id):
		return Result.fail(&"attempt_not_found", "No existe el intento del invitado.")
	var before := _answers.duplicate()
	var result := super.save_answer(answer)
	if not result.is_ok():
		return result
	result = _persist()
	if not result.is_ok():
		_answers.assign(before)
	return result


func finish_attempt(attempt: Attempt) -> Result:
	var before := _attempts.duplicate()
	var result := super.finish_attempt(attempt)
	if not result.is_ok():
		return result
	result = _persist()
	if not result.is_ok():
		_attempts.assign(before)
	return result


func _persist() -> Result:
	var data := _store.snapshot()
	var attempts: Array[Dictionary] = []
	for attempt in _attempts:
		attempts.append(_properties(attempt, ATTEMPT_FIELDS))
	var answers: Array[Dictionary] = []
	for answer in _answers:
		answers.append(_properties(answer, ANSWER_FIELDS))
	data["attempts"] = attempts
	data["answers"] = answers
	return _store.save(data)


func _properties(object: Object, fields: Array) -> Dictionary:
	var values := {}
	for field: String in fields:
		var value: Variant = object.get(field)
		values[field] = String(value) if value is StringName else value
	return values
