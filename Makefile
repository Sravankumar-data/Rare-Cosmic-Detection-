PYTHON ?= python3
VENV_PYTHON ?= .venv/bin/python

.PHONY: install-min test clean

install-min:
	$(PYTHON) -m pip install --upgrade pip
	$(PYTHON) -m pip install pytest requests pydantic pyyaml python-dotenv numpy astropy

# Run the pytest suite, preferring the project virtualenv when available.
test:
	@if [ -x "$(VENV_PYTHON)" ]; then \
		"$(VENV_PYTHON)" -m pytest; \
	else \
		$(PYTHON) -m pytest; \
	fi

clean:
	rm -rf __pycache__ */__pycache__ .pytest_cache
