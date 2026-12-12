package com.github.aivenue.aivenueintellijextension

import com.automation.remarks.junit5.Video
import com.intellij.driver.sdk.ui.components.*
import com.intellij.driver.sdk.wait
import com.intellij.ide.starter.driver.engine.runIdeWithDriver
import com.intellij.ide.starter.ide.IdeProductProvider
import com.intellij.ide.starter.models.TestCase
import com.intellij.ide.starter.plugins.PluginConfigurator
import com.intellij.ide.starter.project.NoProject
import com.intellij.ide.starter.runner.Starter
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.Assertions.assertTrue
import java.awt.event.KeyEvent
import java.io.File
import kotlin.time.Duration.Companion.seconds

class Autocomplete {

    @Video
    @Test
    fun testAutocomplete() {
        val starter = Starter.newContext("testExample", TestCase(IdeProductProvider.IC, NoProject).withVersion("2024.3"))
        PluginConfigurator(starter).installPluginFromFolder(File(System.getProperty("AIVENUE_PLUGIN_DIR")))
        starter.runIdeWithDriver().useDriverAndCloseIde {
            welcomeScreen {
                createNewProjectButton.click()
                button("Create").click()
            }
            ideFrame {
                editorTabs {
                    clickTab("Main.java")
                }
                codeEditor {
                    keyboard {
                        // The caret starts at the top of Main.java, in front of
                        // existing code. Type on a new line at the end so that
                        // code doesn't change how the completion is inserted.
                        hotKey(KeyEvent.VK_CONTROL, KeyEvent.VK_END)
                        enter()
                        enterText("TEST_USER_MESSAGE_0")
                        space()
                    }
                    // The first completion waits for the core process to start
                    wait(15.seconds)
                    keyboard {
                        tab()
                    }
                    assertTrue(text.contains("TEST_LLM_RESPONSE_0")) { text }
                }
            }
        }
    }

}
