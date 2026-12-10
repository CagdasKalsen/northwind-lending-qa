// Jenkins pipeline: starts the system under test with Docker Compose and runs the Playwright suite.
// Needs a Jenkins agent with Docker, Node.js 22 and access to the Docker socket.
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
    }

    stages {
        stage('Start system under test') {
            steps {
                sh 'docker compose up --build -d'
                sh '''
                    for i in $(seq 1 60); do
                      if curl -fsS http://localhost:3000/health/db > /dev/null; then echo "App is up"; exit 0; fi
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
                    sh 'npx playwright install --with-deps chromium'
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
