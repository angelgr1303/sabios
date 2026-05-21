.PHONY: docker-up docker-stop docker-down build test run clean

docker-up:
	cd docker && docker compose up -d

docker-stop:
	cd docker && docker compose stop

docker-down:
	cd docker && docker compose down

build:
	./gradlew build

test:
	./gradlew test

run:
	./gradlew bootRun

clean:
	./gradlew clean
