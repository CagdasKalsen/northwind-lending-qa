// Jenkins pipeline: starts the system under test with Docker Compose and runs the Playwright suite.
// Needs a Jenkins agent with Docker (CLI and Compose), Node.js 22 and Chromium. jenkins/Dockerfile builds one.
// The nightly run uses the default SUITE value (full). Manual runs can pick smoke.

pipeline {
    agent any

    triggers {
        cron('H 2 * * *')   // nightly, full suite
    }

    options {
        timeout(time: 30, unit: 'MINUTES')
        disableConcurrentBuilds()
    }

    parameters {
        choice(name: 'SUITE', choices: ['full', 'smoke'], description: 'full: everything (default, used by the nightly run). smoke: @smoke tests only.')
    }

    environment {
        CI = 'true'
        // Own Compose project, so these containers never clash with a stack started by hand.
        COMPOSE_PROJECT_NAME = 'northwind-ci'
        // The Jenkins container reaches the published ports of the Docker host through this name.
        // On a plain Linux host, jenkins/docker-compose.yml maps it with host-gateway.
        BASE_URL = 'http://host.docker.internal:3000'
        DATABASE_URL = 'postgresql://northwind:northwind@host.docker.internal:5433/northwind'
    }

    stages {
        stage('Check ports are free') {
            steps {
                sh '''
                    for port in 3000 3001 5433; do
                      if bash -c "exec 3<>/dev/tcp/host.docker.internal/$port" 2>/dev/null; then
                        echo "Port $port is already in use on the host. Stop the local stack first: docker compose down"
                        exit 1
                      fi
                    done
                '''
            }
        }

        stage('Start system under test') {
            steps {
                sh 'docker compose up --build -d'
                sh '''
                    for i in $(seq 1 60); do
                      if curl -fsS "$BASE_URL/health/db" > /dev/null; then echo "App is up"; exit 0; fi
                      sleep 2
                    done
                    echo "App did not become healthy in time"; docker compose logs; exit 1
                '''
            }
        }

        stage('Install') {
            steps {
                dir('tests') {
                    sh 'npm ci'
                    // Browsers and their system libraries are in the Jenkins image (jenkins/Dockerfile).
                    // Plain "install" only checks that they are there.
                    sh 'npx playwright install chromium'
                }
            }
        }

        stage('Test') {
            steps {
                dir('tests') {
                    script {
                        if (params.SUITE == 'smoke') {
                            sh 'npm run test:smoke'
                        } else {
                            sh 'npm test'
                        }
                    }
                }
            }
        }
    }

    post {
        always {
            dir('tests') {
                archiveArtifacts artifacts: 'playwright-report/**', allowEmptyArchive: true
                archiveArtifacts artifacts: 'test-results/**', allowEmptyArchive: true
            }
            sh 'docker compose down -v || true'
        }
    }
}
