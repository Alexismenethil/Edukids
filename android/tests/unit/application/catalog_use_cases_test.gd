extends GdUnitTestSuite
## Catálogo y descargas (RF-06, RF-07 y RF-08): qué se muestra a cada tablet, el aviso de espacio
## antes de descargar, la descarga que se corta y continúa, y la instalación con el SHA-256 publicado.

var _store: FakePackageStore
var _files: FakePackageFiles
var _downloader: FakePackageDownloader
var _gateway: FakeCatalogGateway
var _institutions: InMemoryInstitutionRepository


func before_test() -> void:
	_store = FakePackageStore.new()
	_files = FakePackageFiles.new(_store)
	_downloader = FakePackageDownloader.new(_files)
	_gateway = FakeCatalogGateway.new()
	_institutions = InMemoryInstitutionRepository.new()
	_configure("K7M3QX")


func _configure(code: String) -> void:
	var sections: Array[Section] = [Section.new("sec-a", "A")]
	_institutions.save_setup(Institution.new("ins-1", "Escuela", "", 6, 2026, code), sections,
		Teacher.new("tea-1", "Rosa", PinCredential.new("h", "s")))


func _fetch(app_version := "0.1.0") -> Result:
	return await FetchCatalog.new(_gateway, _institutions, _store, _downloader, app_version).execute()


func _ids(response: CatalogResponse) -> Array:
	return response.items.map(func(item: CatalogItemResponse) -> String: return item.id)


func test_it_asks_for_the_grade_and_code_and_says_what_is_new() -> void:
	_store.add("math", [SampleItems.true_false("q1")], "1.0.0")
	_store.add("language", [SampleItems.true_false("q1")], "1.0.0")
	_gateway.entries = [
		FakeCatalogGateway.entry("chl-K7M3QX-0001", {"teacher_code": "K7M3QX", "area": "science"}),
		FakeCatalogGateway.entry("mod-math-6-02"),
		FakeCatalogGateway.entry("mod-math-6-00", {"number": 0, "version": "1.1.0"}),
		FakeCatalogGateway.entry("mod-language-6-00", {"area": "language", "number": 0}),
		FakeCatalogGateway.entry("mod-science-6-09", {"area": "science", "number": 9, "min_app_version": "9.0.0"}),
	]
	var fetched: Result = await _fetch()
	assert_bool(fetched.is_ok()).override_failure_message(fetched.message).is_true()
	assert_dict(_gateway.last_query).is_equal({"grade": 6, "teacher_code": "K7M3QX"})
	var response: CatalogResponse = fetched.value
	assert_array(_ids(response)).contains_exactly(["mod-math-6-00", "mod-math-6-02", "mod-language-6-00",
		"mod-science-6-09", "chl-K7M3QX-0001"])
	var by_id := {}
	for item in response.items:
		by_id[item.id] = item
	assert_str(String(by_id["mod-math-6-00"].status)).is_equal(String(CatalogItemResponse.UPDATE))
	assert_str(by_id["mod-math-6-00"].installed_version).is_equal("1.0.0")
	assert_str(String(by_id["mod-math-6-02"].status)).is_equal(String(CatalogItemResponse.NEW))
	assert_str(String(by_id["mod-language-6-00"].status)).is_equal(String(CatalogItemResponse.INSTALLED))
	assert_str(String(by_id["mod-science-6-09"].status)).is_equal(String(CatalogItemResponse.APP_TOO_OLD))
	assert_str(by_id["mod-math-6-02"].file_name).is_equal("mod-math-6-02-1.0.0.zip")


func test_only_the_challenges_of_the_configured_code_are_shown() -> void:
	_gateway.entries = [FakeCatalogGateway.entry("chl-K7M3QX-0001", {"teacher_code": "K7M3QX"}),
		FakeCatalogGateway.entry("chl-ZZZ999-0001", {"teacher_code": "ZZZ999"}), FakeCatalogGateway.entry("mod-math-6-02")]
	assert_array(_ids((await _fetch()).value)).contains_exactly(["mod-math-6-02", "chl-K7M3QX-0001"])
	_configure("")
	assert_array(_ids((await _fetch()).value)).contains_exactly(["mod-math-6-02"])
	assert_str(str(_gateway.last_query["teacher_code"])).is_empty()


func test_broken_entries_and_other_grades_are_left_out() -> void:
	_gateway.entries = [FakeCatalogGateway.entry("mod-math-6-02", {"sha256": "nope"}),
		FakeCatalogGateway.entry("mod-math-5-02", {"grade": 5}), FakeCatalogGateway.entry("mod-math-6-03", {"size_bytes": 0}),
		FakeCatalogGateway.entry("mod-math-6-04", {"version": "uno"}), FakeCatalogGateway.entry("mod-math-6-05")]
	assert_array(_ids((await _fetch()).value)).contains_exactly(["mod-math-6-05"])


func test_without_a_catalog_or_a_connection_it_explains_what_to_do() -> void:
	_gateway.configured = false
	assert_str(String((await _fetch()).error)).is_equal("catalog_not_configured")
	_gateway.configured = true
	_gateway.failure = Result.fail(&"network_unavailable", "No hay conexión con el catálogo.")
	var offline: Result = await _fetch()
	assert_str(String(offline.error)).is_equal("network_unavailable")


func _ready_to_download(changes: Dictionary = {}) -> CatalogItemResponse:
	var builder := PackageBuilder.new()
	builder.id = "mod-math-6-02"
	builder.kind = "module"
	var package_files := builder.files()
	var url := "https://catalogo.test/v1/packages/mod-math-6-02/1.0.0/download"
	_downloader.serve(url, package_files)
	_files.add_archive("probe", package_files)
	var sha := _files.archive_sha256("probe")
	_files.archives.erase("probe")
	var raw := FakeCatalogGateway.entry("mod-math-6-02", {"sha256": sha, "download_url": url})
	raw.merge(changes, true)
	_gateway.entries = [raw]
	return ((await _fetch()).value as CatalogResponse).items[0]


func _download(item: CatalogItemResponse) -> Result:
	var install := InstallPackage.new(_files, _store, InMemoryPackageRepository.new(), EvaluatorRegistry.standard(), "0.1.0")
	return await DownloadPackage.new(_downloader, _files, install).execute(item)


func test_a_package_is_downloaded_verified_and_installed() -> void:
	var item: CatalogItemResponse = await _ready_to_download()
	var installed: Result = await _download(item)
	assert_bool(installed.is_ok()).override_failure_message(installed.message).is_true()
	assert_array(_files.installed).contains_exactly(["mod-math-6-02"])
	assert_bool(_files.archives.has("user://downloads/mod-math-6-02-1.0.0.zip")).is_false()


func test_it_checks_the_space_before_downloading() -> void:
	var item: CatalogItemResponse = await _ready_to_download()
	_files.space = 1024
	var refused: Result = await _download(item)
	assert_str(String(refused.error)).is_equal("no_space")
	assert_str(refused.message).contains("faltan")
	assert_int(_downloader.calls).is_equal(0)


func test_an_interrupted_download_continues_where_it_stopped() -> void:
	var item: CatalogItemResponse = await _ready_to_download()
	_downloader.cut_next = true
	var cut: Result = await _download(item)
	assert_str(String(cut.error)).is_equal("download_interrupted")
	var again: CatalogItemResponse = ((await _fetch()).value as CatalogResponse).items[0]
	assert_int(again.partial_bytes).is_equal(item.size_bytes / 2)
	var installed: Result = await _download(again)
	assert_bool(installed.is_ok()).override_failure_message(installed.message).is_true()


func test_a_package_that_does_not_match_the_published_checksum_is_thrown_away() -> void:
	var item: CatalogItemResponse = await _ready_to_download({"sha256": "b".repeat(64)})
	var damaged: Result = await _download(item)
	assert_str(String(damaged.error)).is_equal("archive_damaged")
	assert_array(_files.installed).is_empty()
	assert_bool(_files.archives.has("user://downloads/mod-math-6-02-1.0.0.zip")).is_false()


func test_installed_or_too_new_packages_are_not_downloaded() -> void:
	var item: CatalogItemResponse = await _ready_to_download({"min_app_version": "9.0.0"})
	assert_str(String((await _download(item)).error)).is_equal("app_too_old")
	item.status = CatalogItemResponse.INSTALLED
	assert_str(String((await _download(item)).error)).is_equal("already_installed")
	assert_int(_downloader.calls).is_equal(0)
