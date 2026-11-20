extends GdUnitTestSuite
## El catálogo y la descarga por HTTP contra el servidor local (que imita la API v1): lista solo
## los retos del código de docente, y una descarga cortada continúa desde el último byte (RF-06,
## RF-07 y RF-45). También el recorrido completo: consultar, descargar e instalar.

const ROOT := "user://test_catalog"

var _server: LocalCatalogServer
var _module_zip := ROOT.path_join("zips/mod-math-6-02-1.0.0.zip")


func before_test() -> void:
	_remove(ROOT)
	_server = LocalCatalogServer.new()
	add_child(_server)
	assert_int(_server.start()).is_greater(0)
	var module := _builder("mod-math-6-02", "module")
	module.write_zip(_module_zip)
	_server.publish(_module_zip)
	var mine := _builder("chl-K7M3QX-0001", "challenge")
	mine.write_zip(ROOT.path_join("zips/chl-mine.zip"))
	_server.publish(ROOT.path_join("zips/chl-mine.zip"))
	var other := _builder("chl-ZZZ999-0001", "challenge")
	other.write_zip(ROOT.path_join("zips/chl-other.zip"))
	_server.publish(ROOT.path_join("zips/chl-other.zip"), {"teacher_code": "ZZZ999"})


func after_test() -> void:
	_server.queue_free()
	_remove(ROOT)


## Un paquete de unos cientos de KB (con una imagen de relleno) para cortarlo a la mitad.
func _builder(package_id: String, kind: String) -> PackageBuilder:
	var builder := PackageBuilder.new()
	builder.id = package_id
	builder.kind = kind
	var random := RandomNumberGenerator.new()
	random.seed = 7
	var noise := PackedStringArray()
	for i in 24000:
		noise.append("%08x" % random.randi())
	builder.extra = {"images/relleno.png": "".join(noise)}
	return builder


func test_the_catalog_lists_modules_and_only_the_teachers_challenges() -> void:
	var gateway := HttpCatalogGateway.new(_server.url())
	var fetched: Result = await gateway.fetch(6, "K7M3QX")
	assert_bool(fetched.is_ok()).override_failure_message(fetched.message).is_true()
	var ids: Array = fetched.value.map(func(entry: Dictionary) -> String: return entry["id"])
	assert_array(ids).contains_exactly_in_any_order(["mod-math-6-02", "chl-K7M3QX-0001"])
	for entry: Dictionary in fetched.value:
		assert_str(str(entry["download_url"])).starts_with(_server.url() + "/v1/packages/")
	var without_code: Result = await gateway.fetch(6, "")
	assert_int(without_code.value.size()).is_equal(1)


func test_an_interrupted_download_resumes_from_the_last_byte() -> void:
	var entry: Dictionary = (await HttpCatalogGateway.new(_server.url()).fetch(6, "")).value[0]
	var size := int(entry["size_bytes"])
	var downloader := HttpPackageDownloader.new(ROOT.path_join("downloads"))
	_server.cut_after = size / 2
	var first: Result = await downloader.download(entry["download_url"], "mod-math-6-02-1.0.0.zip", size, Callable())
	assert_str(String(first.error)).is_equal("download_interrupted")
	var saved := downloader.partial_bytes("mod-math-6-02-1.0.0.zip")
	assert_int(saved).is_between(1, size - 1)
	var progress: Array[int] = []
	var second: Result = await downloader.download(entry["download_url"], "mod-math-6-02-1.0.0.zip", size,
		func(done: int, _total: int) -> void: progress.append(done))
	assert_bool(second.is_ok()).override_failure_message(second.message).is_true()
	assert_str(_server.requests[-1]["range"]).is_equal("bytes=%d-" % saved)
	assert_int(progress[0]).is_equal(saved)
	assert_str(ZipPackageFiles.new(ROOT).archive_sha256(second.value)).is_equal(entry["sha256"])
	assert_int(downloader.partial_bytes("mod-math-6-02-1.0.0.zip")).is_equal(0)


func test_a_server_that_ignores_ranges_makes_it_start_over() -> void:
	var entry: Dictionary = (await HttpCatalogGateway.new(_server.url()).fetch(6, "")).value[0]
	var size := int(entry["size_bytes"])
	var downloader := HttpPackageDownloader.new(ROOT.path_join("downloads"))
	_server.cut_after = size / 3
	await downloader.download(entry["download_url"], "a.zip", size, Callable())
	_server.ignore_range = true
	var again: Result = await downloader.download(entry["download_url"], "a.zip", size, Callable())
	assert_bool(again.is_ok()).override_failure_message(again.message).is_true()
	assert_str(ZipPackageFiles.new(ROOT).archive_sha256(again.value)).is_equal(entry["sha256"])


func test_without_a_server_it_says_there_is_no_connection() -> void:
	var closed := _server.url()
	_server.stop()
	var fetched: Result = await HttpCatalogGateway.new(closed).fetch(6, "")
	assert_str(String(fetched.error)).is_equal("network_unavailable")
	assert_bool(HttpCatalogGateway.new("").is_configured()).is_false()


func test_fetch_download_and_install_from_the_catalog() -> void:
	var institutions := InMemoryInstitutionRepository.new()
	var sections: Array[Section] = [Section.new("sec-a", "A")]
	institutions.save_setup(Institution.new("ins-1", "Escuela", "", 6, 2026, "K7M3QX"), sections,
		Teacher.new("tea-1", "Rosa", PinCredential.new("h", "s")))
	var folders: Array[String] = [ROOT.path_join("packages")]
	var store := FolderPackageStore.new(folders, EvaluatorRegistry.standard())
	var files := ZipPackageFiles.new(ROOT.path_join("packages"))
	var downloader := HttpPackageDownloader.new(ROOT.path_join("downloads"))
	var fetch := FetchCatalog.new(HttpCatalogGateway.new(_server.url()), institutions, store, downloader, "0.1.0")
	var catalog: Result = await fetch.execute()
	assert_bool(catalog.is_ok()).override_failure_message(catalog.message).is_true()
	var items: Array[CatalogItemResponse] = (catalog.value as CatalogResponse).items
	assert_array(items.map(func(item: CatalogItemResponse) -> String: return item.id)) \
		.contains_exactly(["mod-math-6-02", "chl-K7M3QX-0001"])
	var install := InstallPackage.new(files, store, InMemoryPackageRepository.new(), EvaluatorRegistry.standard(), "0.1.0")
	var download := DownloadPackage.new(downloader, files, install)
	_server.cut_after = items[0].size_bytes / 2
	var cut: Result = await download.execute(items[0])
	assert_str(String(cut.error)).is_equal("download_interrupted")
	var resumed: Result = await fetch.execute()
	assert_int((resumed.value as CatalogResponse).items[0].partial_bytes).is_greater(0)
	var installed: Result = await download.execute((resumed.value as CatalogResponse).items[0])
	assert_bool(installed.is_ok()).override_failure_message(installed.message).is_true()
	assert_str(String((installed.value as InstallResponse).outcome)).is_equal(String(InstallResponse.INSTALLED))
	var after: Result = await fetch.execute()
	assert_str(String((after.value as CatalogResponse).items[0].status)).is_equal(String(CatalogItemResponse.INSTALLED))
	assert_int(downloader.partial_bytes(items[0].file_name)).is_equal(0)


static func _remove(path: String) -> void:
	var directory := DirAccess.open(path)
	if directory == null:
		return
	for name in directory.get_directories():
		_remove(path.path_join(name))
	for name in directory.get_files():
		directory.remove(name)
	DirAccess.remove_absolute(path)


func test_a_slow_download_that_was_cut_still_finishes() -> void:
	var entry: Dictionary = (await HttpCatalogGateway.new(_server.url()).fetch(6, "")).value[0]
	var size := int(entry["size_bytes"])
	var downloader := HttpPackageDownloader.new(ROOT.path_join("downloads"))
	_server.throttle = 12 * 1024
	_server.cut_after = int(size * 0.45)
	await downloader.download(entry["download_url"], "slow.zip", size, Callable())
	var seen: Array[int] = []
	var again: Result = await downloader.download(entry["download_url"], "slow.zip", size,
		func(done: int, _total: int) -> void: seen.append(done))
	assert_bool(again.is_ok()).override_failure_message("%s (llegó hasta %d de %d)" % [again.message, seen[-1] if not seen.is_empty() else 0, size]).is_true()
