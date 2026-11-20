extends GdUnitTestSuite
## Banco de retos (RN-20): azar reproducible, rondas con variantes, `draw`, revancha con retos
## nuevos y reto gemelo en el repaso, también al continuar un intento.


func _mc(item_id: String, round_key: String = "") -> Dictionary:
	var raw := SampleItems.multiple_choice(item_id)
	if not round_key.is_empty():
		raw["round"] = round_key
	return raw


func _tf(item_id: String, round_key: String = "") -> Dictionary:
	var raw := SampleItems.true_false(item_id)
	if not round_key.is_empty():
		raw["round"] = round_key
	return raw


func _level_file(items: Array, draw: Variant = null) -> Dictionary:
	var raw := SampleItems.level_file(items)
	if draw != null:
		raw["draw"] = draw
	return raw


func _parse(items: Array, draw: Variant = null) -> Result:
	var package: ContentPackage = ContentPackage.parse(SampleItems.manifest(["L01"])).value
	return Level.parse(_level_file(items, draw), package, package.find_level("L01"), EvaluatorRegistry.standard())


func _bank() -> Level:
	# Tres rondas: la primera con tres variantes, la segunda con dos y la tercera con una.
	return _parse([_mc("r1a", "r1"), _mc("r1b", "r1"), _mc("r1c", "r1"), _tf("r2a", "r2"), _tf("r2b", "r2"),
		_mc("r3")]).value


## Juega el intento acertando todo y devuelve los ítems que tocaron, en orden.
func _ids(session: LevelSession) -> Array[String]:
	var ids: Array[String] = []
	var step := session.current()
	while step and not step.retry:
		ids.append(step.item.id)
		session.submit(_right(step.item), 0)
		step = session.current()
	return ids


func _right(item: Item) -> Variant:
	if item.type == ItemType.MULTIPLE_CHOICE:
		return item.spec["correct"]
	var answer := {}
	for statement: Dictionary in item.spec["statements"]:
		answer[statement["id"]] = statement["answer"]
	return answer


func _wrong(item: Item) -> Variant:
	if item.type == ItemType.MULTIPLE_CHOICE:
		return "a"
	var answer := {}
	for statement: Dictionary in item.spec["statements"]:
		answer[statement["id"]] = not statement["answer"]
	return answer


# --- Azar reproducible ------------------------------------------------------------------------

func test_the_same_seed_gives_the_same_sequence() -> void:
	var first := SeededRandom.from_text("intento-7")
	var second := SeededRandom.from_text("intento-7")
	for i in 20:
		assert_int(first.next_raw()).is_equal(second.next_raw())


func test_similar_seeds_start_differently() -> void:
	assert_int(SeededRandom.from_text("intento-1").next_raw()).is_not_equal(SeededRandom.from_text("intento-2").next_raw())


func test_numbers_stay_inside_their_range_and_shuffles_keep_every_element() -> void:
	var random := SeededRandom.from_text("")
	for i in 200:
		assert_int(random.next_int(3, 6)).is_between(3, 6)
	var shuffled := random.shuffled([1, 2, 3, 4, 5])
	shuffled.sort()
	assert_array(shuffled).is_equal([1, 2, 3, 4, 5])


# --- Rondas del nivel ---------------------------------------------------------------------------

func test_items_with_the_same_round_are_variants() -> void:
	var level := _bank()
	assert_int(level.rounds.size()).is_equal(3)
	assert_int((level.rounds[0] as Array).size()).is_equal(3)
	assert_int((level.rounds[2] as Array).size()).is_equal(1)
	assert_int(level.question_count()).is_equal(3)
	assert_int(level.bank_count()).is_equal(6)
	assert_bool(level.has_draw()).is_true()


func test_a_level_without_rounds_plays_every_item_in_order() -> void:
	var level: Level = _parse([_mc("q1"), _tf("q2"), _mc("q3")]).value
	assert_bool(level.has_draw()).is_false()
	var session := LevelSession.new(level, EvaluatorRegistry.standard(), "cualquiera")
	assert_array(_ids(session)).is_equal(["q1", "q2", "q3"])


func test_draw_must_fit_the_rounds() -> void:
	assert_bool(_parse([_mc("q1"), _mc("q2")], 0).is_ok()).is_false()
	assert_bool(_parse([_mc("q1"), _mc("q2")], 3).is_ok()).is_false()
	assert_bool(_parse([_mc("q1"), _mc("q2")], 1.5).is_ok()).is_false()
	var level: Level = _parse([_mc("q1"), _mc("q2"), _mc("q3"), _mc("q4")], 2.0).value
	assert_int(level.draw_count).is_equal(2)
	assert_int(level.question_count()).is_equal(2)


func test_an_attempt_cannot_have_more_than_twenty_questions() -> void:
	var items: Array = []
	for i in 21:
		items.append(_mc("q%d" % i))
	assert_bool(_parse(items).is_ok()).is_false()
	assert_bool(_parse(items, 20).is_ok()).is_true()


# --- Sorteo -------------------------------------------------------------------------------------

func test_each_attempt_plays_one_variant_per_round_in_order() -> void:
	var level := _bank()
	var ids := _ids(LevelSession.new(level, EvaluatorRegistry.standard(), "att-1"))
	assert_int(ids.size()).is_equal(3)
	assert_str(ids[0]).starts_with("r1")
	assert_str(ids[1]).starts_with("r2")
	assert_str(ids[2]).is_equal("r3")


func test_the_same_attempt_draws_the_same_challenges() -> void:
	var level := _bank()
	assert_array(_ids(LevelSession.new(level, EvaluatorRegistry.standard(), "att-42"))) \
		.is_equal(_ids(LevelSession.new(level, EvaluatorRegistry.standard(), "att-42")))


func test_different_attempts_meet_every_first_challenge() -> void:
	var level := _bank()
	var firsts := {}
	for i in 60:
		var session := LevelSession.new(level, EvaluatorRegistry.standard(), "att-%d" % i)
		firsts[session.current().item.id] = true
	assert_array(firsts.keys()).contains_exactly_in_any_order(["r1a", "r1b", "r1c"])


func test_draw_picks_some_rounds_without_changing_their_order() -> void:
	var level: Level = _parse([_mc("q1"), _mc("q2"), _mc("q3"), _mc("q4"), _mc("q5")], 3).value
	var seen := {}
	for i in 40:
		var ids := _ids(LevelSession.new(level, EvaluatorRegistry.standard(), "att-%d" % i))
		assert_int(ids.size()).is_equal(3)
		var sorted := ids.duplicate()
		sorted.sort()
		assert_array(ids).is_equal(sorted)
		for item_id in ids:
			seen[item_id] = true
	assert_int(seen.size()).is_equal(5)


func test_a_rematch_prefers_challenges_not_played_last_time() -> void:
	var level := _bank()
	for i in 30:
		var played := {}
		var before := LevelSession.new(level, EvaluatorRegistry.standard(), "prev-%d" % i)
		for item_id in _ids(before):
			played[item_id] = true
		var rematch := _ids(LevelSession.new(level, EvaluatorRegistry.standard(), "next-%d" % i, "", null, played))
		assert_bool(played.has(rematch[0])).is_false()
		assert_bool(played.has(rematch[1])).is_false()
		assert_str(rematch[2]).is_equal("r3")


func test_the_draw_summary_has_one_seal_per_question() -> void:
	var session := LevelSession.new(_bank(), EvaluatorRegistry.standard(), "att-5")
	var drawn := session.draw_summary()
	assert_int(drawn.size()).is_equal(3)
	assert_int(drawn[0]["round"]).is_equal(1)
	assert_int(drawn[2]["round"]).is_equal(3)
	assert_int(drawn[0]["variants"]).is_equal(3)
	assert_int(drawn[1]["variants"]).is_equal(2)
	assert_int(drawn[0]["variant"]).is_between(0, 2)


# --- Reto gemelo --------------------------------------------------------------------------------

func test_a_missed_challenge_comes_back_as_its_twin() -> void:
	var session := LevelSession.new(_bank(), EvaluatorRegistry.standard(), "att-9")
	var first := session.current()
	var outcome := session.submit(_wrong(first.item), 0)
	assert_bool(outcome.will_return).is_true()
	assert_bool(outcome.twin).is_true()
	session.submit(_right(session.current().item), 0)
	session.submit(_right(session.current().item), 0)
	var retry := session.current()
	assert_bool(retry.retry).is_true()
	assert_bool(retry.is_twin()).is_true()
	assert_str(retry.item.id).starts_with("r1")
	assert_str(retry.item.id).is_not_equal(first.item.id)
	assert_str(retry.origin_id).is_equal(first.item.id)
	assert_int(session.current_number()).is_equal(1)
	assert_array(session.progress()).is_equal([LevelSession.CURRENT, LevelSession.RIGHT, LevelSession.RIGHT])
	session.submit(_right(retry.item), 0)
	assert_array(session.progress()).is_equal([LevelSession.FIXED, LevelSession.RIGHT, LevelSession.RIGHT])
	assert_int(session.summary().fixed).is_equal(1)


func test_a_round_with_one_variant_repeats_the_same_question() -> void:
	var session := LevelSession.new(_parse([_mc("solo")]).value, EvaluatorRegistry.standard(), "att-1")
	var outcome := session.submit("a", 0)
	assert_bool(outcome.twin).is_false()
	assert_str(session.current().item.id).is_equal("solo")
	assert_bool(session.current().is_twin()).is_false()


func test_a_resumed_attempt_rebuilds_the_draw_and_its_twins() -> void:
	var level := _bank()
	var session := LevelSession.new(level, EvaluatorRegistry.standard(), "att-77")
	var answers: Array[AttemptAnswer] = []
	var plays := [false, true, true, true]
	for right: bool in plays:
		var step := session.current()
		var value: Variant = _right(step.item) if right else _wrong(step.item)
		var outcome := session.submit(value, 0)
		answers.append(AttemptAnswer.from_outcome("ans-%d" % answers.size(), "att-77", outcome, value, 0))
	var again := LevelSession.new(level, EvaluatorRegistry.standard(), "att-77")
	assert_bool(again.restore(answers)).is_true()
	assert_bool(again.is_finished()).is_true()
	assert_int(again.summary().fixed).is_equal(1)
