from django.contrib.staticfiles.storage import ManifestStaticFilesStorage


class FingerprintStorage(ManifestStaticFilesStorage):
    """Fingerprints file names, including those in JavaScript imports."""

    support_js_module_import_aggregation = True
