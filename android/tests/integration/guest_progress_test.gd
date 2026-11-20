extends GdUnitTestSuite
## El jugador libre conserva personaje e intentos sin crear alumnos ni modificar el aula.

const PATH := "user://test_guest_progress.json"
const ID := GuestStudentRepository.GUEST_ID


func before_test() -> void:
	_remove_test_files()


func after_test() -> void:
	_remove_test_files()


func _remove_test_files() -> void:
	for path in [PATH, PATH + ".tmp"]:
		if FileAccess.file_exists(path):
			DirAccess.remove_absolute(ProjectSettings.globalize_path(path))


func _open() -> GuestFileStore:
	var opened := GuestFileStore.open_file(PATH)
	assert_bool(opened.is_ok()).override_failure_message(opened.message).is_true()
	return opened.value


func test_guest_avatar_survives_reopening_and_is_not_a_classroom_student() -> void:
	var students := GuestStudentRepository.new(_open())
	var traits := {"body": "girl", "skin": 4, "hair_style": 3, "hair_color": 2, "top_color": 5, "bottom_color": 6}
	assert_bool(CustomizeAvatar.new(students).execute(ID, traits).is_ok()).is_true()
	var reopened := GuestStudentRepository.new(_open())
	var profile := GetStudentProfile.new(reopened, FakeClock.new()).execute(ID)
	assert_dict(profile.avatar).is_equal(traits)
	assert_object(reopened.find_student("stu-1")).is_null()
	assert_array(reopened.list_students("sec-a", true)).is_empty()


func test_guest_entry_starts_with_a_character_and_keeps_customization() -> void:
	var entered := CompositionRoot.enter_guest(PATH)
	assert_bool(entered.is_ok()).override_failure_message(entered.message).is_true()
	var editor := CompositionRoot.avatar_editor_presenter()
	assert_bool(Avatar.create(editor.editor().traits).is_ok()).is_true()
	var chosen := {"body": "girl", "skin": 4, "hair_style": 3, "hair_color": 2, "top_color": 5, "bottom_color": 6}
	assert_bool(editor.save(chosen).ok).is_true()
	assert_bool(CompositionRoot.enter_guest(PATH).is_ok()).is_true()
	assert_dict(CompositionRoot.avatar_editor_presenter().editor().traits).is_equal(chosen)


func test_guest_can_resume_and_keep_stars_after_reopening() -> void:
	var source := FakePackageStore.new()
	var package := source.add("math", [SampleItems.multiple_choice("q1"), SampleItems.true_false("q2")])
	var store := GuestPackageStore.new(source)
	var attempts := GuestAttemptRepository.new(_open())
	var sessions := InMemoryLevelSessionStore.new()
	var registry := EvaluatorRegistry.standard()
	var builder := StepBuilder.new(ScriptedRandom.new([0]))
	var ids := SequentialIds.new()
	var clock := FakeClock.new()
	var started := StartLevel.new(store, attempts, sessions, registry, builder, ids, clock).execute(ID, package.id, "L01")
	assert_bool(started.is_ok()).override_failure_message(started.message).is_true()
	var first: LevelStartResponse = started.value
	var answer: AnswerResponse = SubmitAnswer.new(sessions, attempts, ids, clock).execute(first.attempt_id, "b").value
	assert_bool(answer.saved).is_true()

	var reopened := GuestAttemptRepository.new(_open())
	var new_sessions := InMemoryLevelSessionStore.new()
	var resumed := StartLevel.new(store, reopened, new_sessions, registry, builder, ids, clock).execute(ID, package.id, "L01")
	assert_bool(resumed.is_ok()).override_failure_message(resumed.message).is_true()
	var next: LevelStartResponse = resumed.value
	assert_bool(next.resumed).is_true()
	assert_str(next.attempt_id).is_equal(first.attempt_id)
	assert_str(next.step.question_id).is_equal("q2")
	var second: AnswerResponse = SubmitAnswer.new(new_sessions, reopened, ids, clock).execute(next.attempt_id, {"s1": true, "s2": false}).value
	assert_bool(second.saved).is_true()
	var finished := FinishLevel.new(new_sessions, reopened, clock).execute(next.attempt_id)
	assert_bool(finished.is_ok()).override_failure_message(finished.message).is_true()
	assert_bool((finished.value as LevelSummaryResponse).saved).is_true()
	var saved_again := GuestAttemptRepository.new(_open())
	assert_int(int(saved_again.best_stars(ID).get("%s/L01" % package.id, 0))).is_equal(3)
	assert_array(saved_again.list_attempts("stu-1")).is_empty()
	assert_int(saved_again.list_answers(next.attempt_id).size()).is_equal(2)
	assert_dict(saved_again.list_answers(next.attempt_id)[1].value).is_equal({"s1": true, "s2": false})


func test_guest_sees_bundled_modules_but_not_teacher_challenges() -> void:
	var source := FakePackageStore.new()
	var included := source.add("math", [SampleItems.multiple_choice("q1")])
	var teacher := PackageBuilder.new()
	source.add_raw(teacher.manifest(), {"L01": SampleItems.level_file(teacher.items, "L01")})
	var guest := GuestPackageStore.new(source)
	assert_int(guest.list_packages().size()).is_equal(1)
	assert_str(guest.list_packages()[0].id).is_equal(included.id)
	assert_bool(guest.load_level(included.id, "L01").is_ok()).is_true()
	assert_bool(guest.load_level(teacher.id, "L01").is_ok()).is_false()


func test_damaged_guest_data_is_not_silently_replaced() -> void:
	var file := FileAccess.open(PATH, FileAccess.WRITE)
	file.store_string("{datos incompletos")
	file.close()
	var opened := GuestFileStore.open_file(PATH)
	assert_str(str(opened.error)).is_equal("guest_invalid_data")
	assert_str(FileAccess.get_file_as_string(PATH)).is_equal("{datos incompletos")


func test_malformed_guest_data_is_not_silently_replaced() -> void:
	var damaged := '{"version":{},"avatar":{},"attempts":[],"answers":[]}'
	var file := FileAccess.open(PATH, FileAccess.WRITE)
	file.store_string(damaged)
	file.close()
	var opened := GuestFileStore.open_file(PATH)
	assert_str(str(opened.error)).is_equal("guest_invalid_data")
	assert_str(FileAccess.get_file_as_string(PATH)).is_equal(damaged)
