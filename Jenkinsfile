pipeline {
    agent any

    tools {
        nodejs 'NodeJS 22'
    }

    
    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }
	
	stage('Lint') {
             steps {
                dir('services/api') {
                    sh 'npm ci'
                    sh 'npm run lint'
                }
                dir('services/worker') {
                    sh 'npm ci'
                    sh 'npm run lint'
                }
                dir('services/frontend') {
                    sh 'npm ci'
                    sh 'npm run lint'
                }
             }
         }

        stage('API Tests') {
            steps {
                dir('services/api') {
                    sh 'npm ci'
                    sh 'npm test'
                }
            }
        }

        stage('Worker Tests') {
            steps {
                dir('services/worker') {
                    sh 'npm ci'
                    sh 'npm test'
                }
            }
        }

        stage('Frontend Build and Tests') {
            steps {
                dir('services/frontend') {
                    sh 'npm ci'
		    sh 'npm test'
                    sh 'npm run build'		    
                }
            }
        }
        
	stage('Secret Scan') {
             steps {
                  sh '''
                     curl -sSfL \
                      https://github.com/gitleaks/gitleaks/releases/download/v8.24.2/gitleaks_8.24.2_linux_x64.tar.gz \
                      -o /tmp/gitleaks.tar.gz

                     tar -xzf /tmp/gitleaks.tar.gz -C /tmp gitleaks

                     /tmp/gitleaks git . --redact --verbose --no-banner
                 '''
                    }
         }

    }
}
