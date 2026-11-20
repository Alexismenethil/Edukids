extends GdUnitTestSuite
## Banco de retos en la vista (RN-20): sellos de cada ronda y qué preguntas se responden en el mundo.


func test_each_variant_of_a_round_has_its_own_seal() -> void:
	var seen := {}
	for variant in 4:
		seen[PlayMessages.seal(variant, 1)] = true
	assert_int(seen.size()).is_equal(4)
	assert_str(String(PlayMessages.seal(0, 1))).is_equal("inti")
	assert_str(String(PlayMessages.seal(1, 1))).is_equal("killa")


func test_rounds_start_on_different_seals() -> void:
	assert_str(String(PlayMessages.seal(0, 2))).is_not_equal(String(PlayMessages.seal(0, 1)))
	assert_str(String(PlayMessages.seal(2, 3))).is_equal(String(PlayMessages.seal(2, 3)))
	assert_str(PlayMessages.round_label(2, &"killa")).is_equal("Reto 2 · Killa")


func _choice(texts: Array) -> StepResponse:
	var response := StepResponse.new()
	response.type = ItemType.MULTIPLE_CHOICE
	var options: Array = []
	for index in texts.size():
		options.append({"id": "abcdef"[index], "text": texts[index], "image": ""})
	response.data = {"options": options, "multiple": false}
	return response


func test_short_single_choices_are_answered_in_the_world() -> void:
	assert_bool(LevelPresenter._fits_world(_choice(["12", "32", "36", "64"]))).is_true()
	assert_bool(LevelPresenter._fits_world(_choice(["Intestino delgado", "Estómago"]))).is_true()


func test_long_options_readings_and_other_types_stay_on_the_card() -> void:
	assert_bool(LevelPresenter._fits_world(_choice(["Para invitar a las personas a la feria.", "Para contar"]))).is_false()
	assert_bool(LevelPresenter._fits_world(_choice(["1", "2", "3", "4", "5"]))).is_false()
	var reading := _choice(["Sí", "No"])
	reading.unit = {"title": "La feria"}
	assert_bool(LevelPresenter._fits_world(reading)).is_false()
	var numeric := StepResponse.new()
	numeric.type = ItemType.NUMERIC
	assert_bool(LevelPresenter._fits_world(numeric)).is_false()
